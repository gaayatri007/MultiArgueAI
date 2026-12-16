"use strict";

const path = require("node:path");
const mammoth = require("mammoth");
const { PDFParse } = require("pdf-parse");
const { createWorker } = require("tesseract.js");

const MAX_DOCUMENT_TEXT_CHARS = 50_000;
const SUPPORTED_EXTENSIONS = new Set([
  ".pdf",
  ".docx",
  ".txt",
  ".csv",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
let ocrWorkerPromise;

function documentError(message, status) {
  return Object.assign(new Error(message), { status });
}

function hasExpectedImageSignature(extension, buffer) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (extension === ".png") {
    return buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (extension === ".jpg" || extension === ".jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return extension === ".webp"
    && buffer.length >= 12
    && buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP";
}

function getOcrWorker() {
  if (!ocrWorkerPromise) {
    const languageDataPath = path.join(
      path.dirname(require.resolve("@tesseract.js-data/eng")),
      "4.0.0_best_int",
    );
    ocrWorkerPromise = createWorker("eng", 1, {
      langPath: languageDataPath,
      gzip: true,
      cacheMethod: "none",
    }).catch((error) => {
      ocrWorkerPromise = undefined;
      throw error;
    });
  }
  return ocrWorkerPromise;
}

async function extractImageText(upload, extension) {
  if (!hasExpectedImageSignature(extension, upload.buffer)) {
    throw documentError(`${upload.filename} is not a valid ${extension.slice(1).toUpperCase()} image.`, 415);
  }

  try {
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(upload.buffer);
    return String(data.text || "");
  } catch (error) {
    console.error("Printed-text OCR failed:", error.message || error);
    throw documentError(
      `Could not read printed English text from ${upload.filename}. Try a clear PNG, JPG, or WebP image.`,
      422,
    );
  }
}

async function extractDocument(upload) {
  const extension = path.extname(upload.filename).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    throw documentError(
      `${upload.filename || "A document"} has an unsupported format. Use PDF, DOCX, TXT, CSV, PNG, JPG, or WebP.`,
      415,
    );
  }

  let text;
  try {
    if (extension === ".pdf") {
      const parser = new PDFParse({ data: upload.buffer });
      try {
        const result = await parser.getText();
        text = result.text;
      } finally {
        await parser.destroy();
      }
    } else if (extension === ".docx") {
      const result = await mammoth.extractRawText({ buffer: upload.buffer });
      text = result.value;
    } else if (IMAGE_EXTENSIONS.has(extension)) {
      text = await extractImageText(upload, extension);
    } else {
      text = upload.buffer.toString("utf8");
    }
  } catch (error) {
    if (error.status) throw error;
    throw documentError(
      `Could not extract text from ${upload.filename}. Check that the file is valid and not password-protected.`,
      422,
    );
  }

  text = String(text || "").replace(/\0/g, "").trim();
  if (!text) {
    const hint = extension === ".pdf"
      ? " Scanned PDFs need OCR and are not supported."
      : IMAGE_EXTENSIONS.has(extension)
        ? " Image OCR is intended for printed English text; handwriting is not supported."
        : "";
    throw documentError(`No readable text was found in ${upload.filename}.${hint}`, 422);
  }
  return { name: upload.filename, text };
}

async function extractDocuments(uploads) {
  const documents = [];
  let remainingChars = MAX_DOCUMENT_TEXT_CHARS;
  let truncated = false;

  for (const upload of uploads) {
    const document = await extractDocument(upload);
    if (document.text.length > remainingChars) {
      document.text = document.text.slice(0, remainingChars);
      truncated = true;
    }
    remainingChars -= document.text.length;
    documents.push(document);
  }
  return { documents, truncated };
}

async function terminateOcrWorker() {
  if (!ocrWorkerPromise) return;
  const worker = await ocrWorkerPromise;
  ocrWorkerPromise = undefined;
  await worker.terminate();
}

module.exports = {
  extractDocuments,
  MAX_DOCUMENT_TEXT_CHARS,
  SUPPORTED_EXTENSIONS,
  terminateOcrWorker,
};
