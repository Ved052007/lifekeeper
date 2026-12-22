"""Offline synthetic retrieval evaluator. Reads local ONNX data and JSON lines only."""
import json
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class Model:
    def __init__(self, folder):
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(str(folder / "model.onnx"), options, providers=["CPUExecutionProvider"])
        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=256)
        self.tokenizer.enable_padding()

    def encode(self, texts, *, pairs=False):
        batch = self.tokenizer.encode_batch(texts)
        values = {
            "input_ids": [entry.ids for entry in batch],
            "attention_mask": [entry.attention_mask for entry in batch],
            "token_type_ids": [entry.type_ids for entry in batch],
        }
        inputs = {item.name: np.asarray(values[item.name], dtype=np.int64) for item in self.session.get_inputs()}
        output = self.session.run(None, inputs)[0]
        if not np.isfinite(output).all():
            raise ValueError("Invalid model output")
        if pairs:
            if output.shape != (len(batch), 1):
                raise ValueError("Expected one relevance logit per pair")
            return output[:, 0]
        mask = inputs["attention_mask"][:, :, None].astype(np.float32)
        vectors = (output * mask).sum(axis=1) / mask.sum(axis=1)
        return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-12)


def main():
    root = Path(sys.argv[1])
    dense = Model(root / "dense")
    cross = Model(root / "cross")
    corpus = json.loads(sys.stdin.buffer.readline())
    ids = list(corpus)
    index = dense.encode(list(corpus.values()))
    print(json.dumps({"rows": len(ids), "dimensions": index.shape[1]}), flush=True)
    for line in sys.stdin.buffer:
        request = json.loads(line)
        query = request["question"]
        candidates = request.get("candidates")
        if candidates is None:
            scores = index @ dense.encode([query])[0]
            result = [ids[i] for i in np.argsort(-scores, kind="stable")[:15]]
        elif candidates:
            if len(candidates) > 12:
                raise ValueError("Cross-encoder batch too large")
            scores = cross.encode([(query, corpus[key]) for key in candidates], pairs=True)
            result = [candidates[i] for i in np.argsort(-scores, kind="stable")]
        else:
            result = []
        print(json.dumps(result), flush=True)


if __name__ == "__main__":
    main()
