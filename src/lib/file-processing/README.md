# File processing

The server routes and Inbox worker use `fileProcessor.processFileWithFallback` from `index.ts`. Pass a Node Buffer and MIME type, or a File. The result carries extracted text, the selected method, available metadata and an error where applicable. A scanned or unreadable source may yield empty text with an OCR status. Callers must distinguish that state from readable evidence.

The server handles text and structured text, PDF, DOCX, supported spreadsheet bytes and images. Docling is enabled through the server configuration. The main parser uses pdf-parse for PDF text, Tesseract for supported images, Mammoth for Word and ExcelJS for spreadsheets. Original files stay in the document storage path.

Run the source suite with `npm test -- --runInBand src/lib/file-processing`. The integration and browser workflows remain documented in `docs/evolution/PHASE_ZERO.md`. Older standalone adapter commands were retired in Phase 2.
