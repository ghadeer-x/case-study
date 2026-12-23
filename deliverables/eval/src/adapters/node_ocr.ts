/**
 * @module
 * Offline Node-side OCR adapter for scanned and corrupted-text PDF pages.
 *
 * Renders requested PDF pages via headless Playwright Chromium + pdfjs-dist (matching the browser app's
 * exact rendering engine) and runs local `tesseract.js` (`eng` + `ara`) using the workspace's offline
 * traineddata packages — zero network calls and zero native C++ canvas bindings.
 */

import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ocrScale, readOcrWords, type OcrBlock, type OcrRegion, type TextRun } from "@a27/document-extraction";
import type { PDFDocumentProxy } from "pdfjs-dist";

export interface PdfPageOcr {
  recognizePages(
    pdfBytes: Uint8Array,
    pageNumbers: readonly number[],
    scale?: number,
  ): Promise<ReadonlyMap<number, readonly TextRun[]>>;
  close(): Promise<void>;
}

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const APP_PKG = path.join(REPO_ROOT, "ugly_skeleton/app/package.json");
const EVAL_PKG = path.join(REPO_ROOT, "deliverables/eval/package.json");

interface TesseractWorker {
  recognize(
    image: Buffer,
    options?: Record<string, unknown>,
    output?: Record<string, boolean>,
  ): Promise<{ data: { text: string; confidence: number; blocks?: OcrBlock[] | null } }>;
  terminate(): Promise<unknown>;
}

interface PlaywrightBrowser {
  newContext(): Promise<PlaywrightContext>;
  close(): Promise<void>;
}

// Only the evaluation tab owns this raster. Each page replaces the previous one.
interface Raster {
  width: number;
  height: number;
  getContext(id: "2d"): {
    fillStyle: string;
    fillRect(x: number, y: number, w: number, h: number): void;
    drawImage(image: Raster, ...args: number[]): void;
  };
  toDataURL(type: string): string;
}
interface EvaluationTab {
  document: { createElement(tag: "canvas"): Raster };
  pdf: PDFDocumentProxy;
  image: Raster;
}
const png = (url: string) => Buffer.from(url.slice("data:image/png;base64,".length), "base64");
interface PlaywrightContext {
  newPage(): Promise<PlaywrightPage>;
  close(): Promise<void>;
}
interface PlaywrightPage {
  route(
    url: string,
    handler: (route: {
      request(): { url(): string };
      fulfill(response: { status?: number; contentType?: string; body?: Buffer | string }): Promise<void>;
    }) => Promise<void> | void,
  ): Promise<void>;
  goto(url: string): Promise<unknown>;
  evaluate<R, A>(fn: (arg: A) => Promise<R> | R, arg: A): Promise<R>;
  close(): Promise<void>;
}

/** Create an isolated private temp directory containing symlinks to both offline `eng` and `ara` traineddata.gz files. */
function prepareOfflineLangDir(): string {
  const appReq = createRequire(APP_PKG);
  const engFile = appReq.resolve("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz");
  const araFile = appReq.resolve("@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "a27-offline-tessdata-"));
  for (const [name, target] of [
    ["eng.traineddata.gz", engFile],
    ["ara.traineddata.gz", araFile],
  ] as const) {
    fs.symlinkSync(target, path.join(dir, name));
  }
  return dir;
}

function resolvePdfjsBundle(): { pdfMjs: Buffer; workerMjs: Buffer; wasmDir: string } {
  const evalReq = createRequire(EVAL_PKG);
  const pdfPath = evalReq.resolve("pdfjs-dist/legacy/build/pdf.mjs");
  const workerPath = evalReq.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const wasmDir = path.resolve(path.dirname(pdfPath), "../../wasm");
  return {
    pdfMjs: fs.readFileSync(pdfPath),
    workerMjs: fs.readFileSync(workerPath),
    wasmDir,
  };
}

export class PlaywrightTesseractOcr implements PdfPageOcr {
  private browser?: Promise<PlaywrightBrowser>;
  private worker?: Promise<TesseractWorker>;
  private langDir?: string;
  private pdfBundle?: { pdfMjs: Buffer; workerMjs: Buffer; wasmDir: string };

  private async getBrowser(): Promise<PlaywrightBrowser> {
    if (!this.browser) {
      this.browser = (async () => {
        const appReq = createRequire(APP_PKG);
        const pw = appReq("playwright") as { chromium: { launch(): Promise<PlaywrightBrowser> } };
        return pw.chromium.launch();
      })();
    }
    return this.browser;
  }

  private async getWorker(): Promise<TesseractWorker> {
    if (!this.worker) {
      this.worker = (async () => {
        const langPath = prepareOfflineLangDir();
        this.langDir = langPath;
        try {
          const appReq = createRequire(APP_PKG);
          const { createWorker, OEM } = appReq("tesseract.js") as {
            createWorker(
              langs: string[],
              oem: number,
              opts: Record<string, unknown>,
            ): Promise<TesseractWorker>;
            OEM: { LSTM_ONLY: number };
          };
          return await createWorker(["eng", "ara"], OEM.LSTM_ONLY, {
            langPath,
            cacheMethod: "none",
            gzip: true,
          });
        } catch (error) {
          this.cleanupLangDir();
          this.worker = undefined;
          throw error;
        }
      })();
    }
    return this.worker;
  }

  private cleanupLangDir(): void {
    if (!this.langDir) return;
    const dir = this.langDir;
    this.langDir = undefined;
    fs.rmSync(dir, { recursive: true, force: true });
  }

  public async recognizePages(
    pdfBytes: Uint8Array,
    pageNumbers: readonly number[],
    scale?: number,
  ): Promise<ReadonlyMap<number, readonly TextRun[]>> {
    const results = new Map<number, readonly TextRun[]>();
    if (pageNumbers.length === 0) return results;

    this.pdfBundle ??= resolvePdfjsBundle();
    const { pdfMjs, workerMjs, wasmDir } = this.pdfBundle;
    const browser = await this.getBrowser();
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await page.route("http://pdf-ocr.local/**", async (route) => {
        const pathname = new URL(route.request().url()).pathname;
        if (pathname === "/index.html") {
          await route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><html><body></body></html>" });
        } else if (pathname === "/pdf.mjs") {
          await route.fulfill({ status: 200, contentType: "application/javascript", body: pdfMjs });
        } else if (pathname === "/pdf.worker.mjs") {
          await route.fulfill({ status: 200, contentType: "application/javascript", body: workerMjs });
        } else if (pathname === "/doc.pdf") {
          await route.fulfill({ status: 200, contentType: "application/pdf", body: Buffer.from(pdfBytes) });
        } else if (pathname.startsWith("/wasm/")) {
          const file = path.basename(pathname);
          const full = path.join(wasmDir, file);
          if (fs.existsSync(full)) {
            const contentType = file.endsWith(".wasm") ? "application/wasm" : "application/javascript";
            await route.fulfill({ status: 200, contentType, body: fs.readFileSync(full) });
          } else {
            await route.fulfill({ status: 404, body: "Not found" });
          }
        } else {
          await route.fulfill({ status: 404, body: "Not found" });
        }
      });

      await page.goto("http://pdf-ocr.local/index.html");
      await page.evaluate(async () => {
        const tab = globalThis as unknown as EvaluationTab;
        const url = "http://pdf-ocr.local/pdf.mjs";
        const pdfjs = await import(url) as typeof import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "http://pdf-ocr.local/pdf.worker.mjs";
        tab.pdf = await pdfjs.getDocument({
          url: "http://pdf-ocr.local/doc.pdf", wasmUrl: "http://pdf-ocr.local/wasm/",
          enableXfa: false, disableFontFace: true, maxImageSize: 16_777_216, verbosity: 0,
        }).promise;
        tab.image = tab.document.createElement("canvas");
      }, undefined);
      const worker = await this.getWorker();
      for (const number of pageNumbers) {
        const size = await page.evaluate(async n => {
          const { pdf } = globalThis as unknown as EvaluationTab;
          const { width, height } = (await pdf.getPage(n)).getViewport({ scale: 1 });
          return { width, height };
        }, number);
        const renderScale = ocrScale(size.width, size.height, scale);
        const source = await page.evaluate(async ({ number, renderScale }) => {
          const { pdf, image } = globalThis as unknown as EvaluationTab;
          const scan = await pdf.getPage(number);
          const viewport = scan.getViewport({ scale: renderScale });
          image.width = Math.ceil(viewport.width);
          image.height = Math.ceil(viewport.height);
          try {
            await scan.render({ canvas: image, viewport }).promise;
            for (const objects of [scan.objs, scan.commonObjs]) {
              for (const [, value] of objects) if (value === null) throw Error("Unable to decode PDF image");
            }
            return image.toDataURL("image/png");
          } finally {
            scan.cleanup();
          }
        }, { number, renderScale });
        const { data } = await worker.recognize(png(source), {}, { blocks: true });
        const runs = await readOcrWords(data.blocks, renderScale, async region => {
          const url = await page.evaluate(({ x, y, width, height, padding }: OcrRegion) => {
            const { document, image } = globalThis as unknown as EvaluationTab;
            const crop = document.createElement("canvas");
            crop.width = width + 2 * padding;
            crop.height = height + 2 * padding;
            const ctx = crop.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, crop.width, crop.height);
            ctx.drawImage(image, x, y, width, height, padding, padding, width, height);
            return crop.toDataURL("image/png");
          }, region);
          return (await worker.recognize(png(url), { tessedit_pageseg_mode: "7" }, { text: true })).data;
        });
        results.set(number, runs);
      }
    } finally {
      await page.close();
      await context.close();
    }

    return results;
  }

  public async close(): Promise<void> {
    try {
      if (this.worker) {
        const pending = this.worker;
        this.worker = undefined;
        await (await pending).terminate();
      }
      if (this.browser) {
        const pending = this.browser;
        this.browser = undefined;
        await (await pending).close();
      }
    } finally {
      this.cleanupLangDir();
    }
  }
}
