/**
 * @module
 * Implements the PDF renderer port using PDFKit to generate clean A4 legal PDF files.
 */

import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { PdfRenderer } from "../ports/index.js";
import type { LegalDocumentSpec, TableBlock } from "../domain/index.js";

/**
 * Driven Adapter: renders LegalDocumentSpec to clean A4 PDFs using pdfkit.
 */
export class PdfkitPdfRenderer implements PdfRenderer {
  public async render(spec: LegalDocumentSpec, outputPath: string): Promise<number> {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });

    return new Promise<number>((resolve, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 64, bottom: 60, left: 54, right: 54 },
        bufferPages: true,
        info: {
          Title: spec.title,
          Author: "A27 Synthetic Eval Generator",
        },
      });

      const stream = fs.createWriteStream(outputPath);
      stream.on("error", reject);
      doc.on("error", reject);
      doc.pipe(stream);

      const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#4b5563")
        .text(spec.kicker.toUpperCase(), { characterSpacing: 0.6 });

      doc.moveDown(0.25);
      doc.font("Times-Bold").fontSize(15).fillColor("#111827").text(spec.title);
      doc.moveDown(0.25);
      doc.font("Times-Roman").fontSize(10).fillColor("#374151").text(spec.metaLine);

      doc.moveDown(0.5);
      const ruleY = doc.y;
      doc
        .strokeColor("#1f2937")
        .lineWidth(1.2)
        .moveTo(doc.page.margins.left, ruleY)
        .lineTo(doc.page.margins.left + contentWidth, ruleY)
        .stroke();
      doc.moveDown(0.8);

      for (const section of spec.sections) {
        if (doc.y > doc.page.height - 130) {
          doc.addPage();
        }
        doc.font("Times-Bold").fontSize(11.5).fillColor("#111827").text(section.heading);
        doc.moveDown(0.25);

        if (section.paragraphs) {
          doc.font("Times-Roman").fontSize(10.5).fillColor("#1a1a1a");
          for (const para of section.paragraphs) {
            doc.text(para, { align: "left", lineGap: 2 });
            doc.moveDown(0.45);
          }
        }

        if (section.table) {
          this.drawTable(doc, section.table, doc.page.margins.left, contentWidth);
          doc.moveDown(0.6);
        }
      }

      if (doc.y > doc.page.height - 165) {
        doc.addPage();
      }
      doc.moveDown(0.6);
      const sigTop = doc.y;
      doc
        .strokeColor("#d1d5db")
        .lineWidth(0.75)
        .moveTo(doc.page.margins.left, sigTop)
        .lineTo(doc.page.margins.left + contentWidth, sigTop)
        .stroke();
      doc.moveDown(0.6);

      doc
        .font("Times-Roman")
        .fontSize(10)
        .fillColor("#1a1a1a")
        .text(
          "IN WITNESS WHEREOF the parties have executed this document on the date first written above.",
        );
      doc.moveDown(0.8);

      const colWidth = contentWidth / 2 - 10;
      const leftX = doc.page.margins.left;
      const rightX = doc.page.margins.left + colWidth + 20;
      const sigRowY = doc.y;

      doc
        .font("Times-Bold")
        .fontSize(9.5)
        .text("THE BORROWER", leftX, sigRowY, { width: colWidth })
        .font("Times-Roman")
        .text(`For and on behalf of ${spec.borrower}`, leftX, doc.y + 2, { width: colWidth })
        .moveDown(1.4)
        .text("______________________________", leftX, doc.y, { width: colWidth })
        .text("Authorised Signatory", leftX, doc.y + 2, { width: colWidth });

      doc
        .font("Times-Bold")
        .fontSize(9.5)
        .text("THE LENDER", rightX, sigRowY, { width: colWidth })
        .font("Times-Roman")
        .text(`For and on behalf of ${spec.lender}`, rightX, doc.y + 2, { width: colWidth })
        .moveDown(1.4)
        .text("______________________________", rightX, doc.y, { width: colWidth })
        .text("Authorised Signatory", rightX, doc.y + 2, { width: colWidth });

      const range = doc.bufferedPageRange();
      const totalPages = range.count;
      for (let i = 0; i < totalPages; i++) {
        doc.switchToPage(range.start + i);
        const savedBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;

        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor("#6b7280")
          .text(spec.headerLabel, 54, 28, { width: contentWidth, lineBreak: false });

        doc.text(
          `CONFIDENTIAL — SYNTHETIC EVALUATION DOCUMENT    |    Page ${i + 1} of ${totalPages}`,
          54,
          doc.page.height - 34,
          { width: contentWidth, lineBreak: false },
        );

        doc.page.margins.bottom = savedBottom;
      }

      stream.on("finish", () => resolve(totalPages));
      doc.end();
    });
  }

  private drawTable(
    doc: PDFKit.PDFDocument,
    table: TableBlock,
    startX: number,
    totalWidth: number,
  ): void {
    const cols = table.headers.length;
    const colWidth = totalWidth / cols;
    const padX = 6;
    const padY = 5;

    const renderRow = (cells: string[], isHeader: boolean) => {
      doc.font(isHeader ? "Times-Bold" : "Times-Roman").fontSize(9.5);
      const heights = cells.map((cell) =>
        doc.heightOfString(cell, { width: colWidth - padX * 2 }),
      );
      const rowHeight = Math.max(...heights) + padY * 2;

      if (doc.y + rowHeight > doc.page.height - 75) {
        doc.addPage();
      }

      const rowY = doc.y;
      for (let c = 0; c < cols; c++) {
        const cellX = startX + c * colWidth;
        if (isHeader) {
          doc.save().fillColor("#f3f4f6").rect(cellX, rowY, colWidth, rowHeight).fill().restore();
        }
        doc
          .strokeColor("#9ca3af")
          .lineWidth(0.5)
          .rect(cellX, rowY, colWidth, rowHeight)
          .stroke();

        doc
          .fillColor("#111827")
          .font(isHeader ? "Times-Bold" : "Times-Roman")
          .fontSize(9.5)
          .text(cells[c] ?? "", cellX + padX, rowY + padY, {
            width: colWidth - padX * 2,
          });
      }
      doc.y = rowY + rowHeight;
      doc.x = startX;
    };

    renderRow(table.headers, true);
    for (const row of table.rows) {
      renderRow(row, false);
    }
  }
}
