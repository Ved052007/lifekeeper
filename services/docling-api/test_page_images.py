import base64
import asyncio
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

import pymupdf as fitz
import httpx
from fastapi.testclient import TestClient
from starlette.formparsers import MultiPartParser

import main


def synthetic_pdf(pages=1, width=240, height=320):
    with fitz.open() as pdf:
        for _ in range(pages):
            page = pdf.new_page(width=width, height=height)
            page.insert_text((20, 30), "Synthetic policy")
        return pdf.tobytes()


class PageImageTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.headers = {"Authorization": "Bearer phase-one-test"}
        env = patch.dict(os.environ, {"DOCLING_API_TOKEN": "phase-one-test"})
        env.start()
        self.addCleanup(env.stop)

    def extract(self, data=None, *, max_pages=1, dpi=150, authorized=True):
        return self.client.post("/extract-page-images", data={"max_pages": max_pages, "dpi": dpi},
                                files={"file": ("synthetic.pdf", data if data is not None else synthetic_pdf(), "application/pdf")},
                                headers=self.headers if authorized else {})

    def test_token_and_small_pdf(self):
        self.assertEqual(self.extract(authorized=False).status_code, 401)
        response = self.extract(synthetic_pdf(2))
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertEqual(data["num_pages"], 1)
        image = data["images"][0]
        self.assertEqual(image["width"], 500)
        self.assertTrue(base64.b64decode(image["base64"], validate=True).startswith(b"\x89PNG"))

    def test_rejects_bounds_and_serves_next_request(self):
        for pages, dpi in [(0, 150), (11, 150), (1, 71), (1, 201)]:
            with self.subTest(pages=pages, dpi=dpi):
                self.assertEqual(self.extract(max_pages=pages, dpi=dpi).status_code, 422)
        self.assertEqual(self.extract(synthetic_pdf(main.PDF_PAGE_COUNT + 1)).status_code, 413)
        self.assertEqual(self.extract(synthetic_pdf(width=4000, height=4000)).status_code, 413)
        self.assertEqual(self.extract(b"unreadable synthetic file").status_code, 422)
        with patch.object(main, "PAGE_IMAGE_RESPONSE_BYTES", 1100):
            self.assertEqual(self.extract().status_code, 413)
        self.assertEqual(self.extract().status_code, 200)

    def test_declared_and_streamed_request_size(self):
        with patch.object(main, "PAGE_IMAGE_REQUEST_BYTES", 512):
            self.assertEqual(self.extract().status_code, 413)
            prefix = b'--fixture\r\nContent-Disposition: form-data; name="file"; filename="synthetic.pdf"\r\n\r\n'
            chunks = iter([prefix, b"0" * 400, b"0" * 400, b"\r\n--fixture--\r\n"])
            response = self.client.post("/extract-page-images", content=chunks, headers={**self.headers,
                                        "Content-Type": "multipart/form-data; boundary=fixture"})
            self.assertEqual(response.status_code, 413, response.text)
        self.assertEqual(self.extract().status_code, 200)

    def test_busy_worker_health_and_cleanup(self):
        entered = threading.Event()
        resume = threading.Event()
        real_render = main.render_page_images

        def hold_render(*args):
            entered.set()
            if not resume.wait(5):
                raise RuntimeError("Fixture did not release its worker")
            return real_render(*args)

        with tempfile.TemporaryDirectory() as tmp, patch.object(tempfile, "tempdir", tmp), \
                patch.object(MultiPartParser, "spool_max_size", 256), \
                patch.object(main, "render_page_images", hold_render), ThreadPoolExecutor(1) as worker:
            pending = worker.submit(self.extract)
            try:
                self.assertTrue(entered.wait(5))
                self.assertEqual(self.client.get("/health").status_code, 200)
                self.assertEqual(self.extract().status_code, 503)
                self.assertEqual(list(Path(tmp).iterdir()), [])
            finally:
                resume.set()
            self.assertEqual(pending.result(timeout=5).status_code, 200)
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_upload_deadline_releases_the_slot(self):
        async def slow_upload():
            yield b'--fixture\r\nContent-Disposition: form-data; name="file"; filename="synthetic.pdf"\r\n\r\n'
            await asyncio.sleep(1)
            yield b"\r\n--fixture--\r\n"

        async def request():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url="http://test") as client:
                return await client.post("/extract-page-images", content=slow_upload(), headers={**self.headers,
                                         "Content-Type": "multipart/form-data; boundary=fixture"})

        with patch.object(main, "PAGE_IMAGE_UPLOAD_SECONDS", 0.1):
            self.assertEqual(asyncio.run(request()).status_code, 408)
        self.assertEqual(self.extract().status_code, 200)


if __name__ == "__main__":
    unittest.main()
