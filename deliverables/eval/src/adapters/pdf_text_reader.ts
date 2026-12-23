/**
 * @module
 * Reads the text layer of a PDF outside the browser, page by page, with optional OCR fallback for scanned
 * or corrupted-text pages using the same `assessPageText` rules as the app.
 */

import {
  assemblePage, assessPageText, languageOf, placeRun, type DocumentText, type PageText,
} from "@a27/document-extraction";
import { getDocument, Util } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { SourceDocument } from "../ports/index.js";
import type { PdfPageOcr } from "./node_ocr.js";

export interface ReadPdfOptions {
  /** Optional OCR provider used for pages where `assessPageText` reports `needsOcr: true`. */
  ocr?: PdfPageOcr;
  /** Cap the number of pages sent to OCR per document (prioritizing `priorityPages`, then early pages). */
  maxOcrPages?: number;
  /** 1-based page numbers to prioritize if OCR is capped. */
  priorityPages?: readonly number[];
}

export async function readPdfText(
  { filename, bytes }: SourceDocument,
  options?: ReadPdfOptions,
): Promise<DocumentText> {
  // pdf.js takes ownership of the buffer it is given, so it gets a copy.
  const pdf = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  try {
    const pages: PageText[] = [];
    const needingOcr: number[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const runs = items.flatMap((item) => ("str" in item ? [placeRun(item, Util.transform(viewport.transform, item.transform))] : []));
      const text = assemblePage(runs).text;
      if (assessPageText(text).needsOcr) needingOcr.push(number);
      pages.push({ number, origin: "native", text });
    }

    if (options?.ocr && needingOcr.length > 0) {
      const priority = options.priorityPages ?? [];
      const ordered = [
        ...priority.filter((p) => needingOcr.includes(p)),
        ...needingOcr.filter((p) => !priority.includes(p)),
      ];
      const chosen = options.maxOcrPages !== undefined ? ordered.slice(0, options.maxOcrPages) : ordered;
      if (chosen.length > 0) {
        const ocrRuns = await options.ocr.recognizePages(bytes, chosen);
        for (const [pageNum, runs] of ocrRuns) {
          const { text, ocr } = assemblePage(runs);
          pages[pageNum - 1] = { number: pageNum, origin: "ocr", text, ocr };
        }
      }
    }

    return { revision: filename, language: languageOf(pages.map((page) => page.text).join("\n")), pages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
