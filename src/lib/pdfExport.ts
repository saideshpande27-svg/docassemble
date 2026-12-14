import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type {
  OrganizedFileDecision,
  RequiredDocumentSpec,
} from '../shared/schemes';

export interface UploadedLocalFile {
  id: string;
  file: File;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
}

function sanitizePdfText(input: string): string {
  // Standard PDF Helvetica fonts support WinAnsi characters cleanly
  return input
    .replace(/₹/g, 'INR ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = sanitizePdfText(text).split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

async function convertWebpToPngBytes(file: File): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image conversion failed'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function downloadArrangedPdfBundle(params: {
  schemeTitle: string;
  ministryOrDept: string;
  stateUt: string;
  applicantName: string;
  applicantCategory: string;
  officialPortal: string;
  requiredDocs: RequiredDocumentSpec[];
  arrangedFiles: OrganizedFileDecision[];
  excludedCount: number;
  missingDocs: string[];
  uploadedFiles: UploadedLocalFile[];
}): Promise<void> {
  const outPdf = await PDFDocument.create();
  const fontRegular = await outPdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await outPdf.embedFont(StandardFonts.HelveticaBold);

  // A4 Portrait (595.28 x 841.89 pt — standard Indian Government paper size)
  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;
  const margin = 46;

  // Page 1: Official Document Index & Arrangement Cover Sheet
  const indexPage = outPdf.addPage([A4_WIDTH, A4_HEIGHT]);
  let y = A4_HEIGHT - 54;

  indexPage.drawText('INDIAN GOVERNMENT SCHEME — ARRANGED DOCUMENT PACKET', {
    x: margin,
    y,
    size: 10,
    font: fontBold,
    color: rgb(0.11, 0.31, 0.85),
  });
  y -= 24;

  for (const line of wrapLines(params.schemeTitle, 52)) {
    indexPage.drawText(line, {
      x: margin,
      y,
      size: 17,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 21;
  }

  y -= 6;
  indexPage.drawLine({
    start: { x: margin, y },
    end: { x: A4_WIDTH - margin, y },
    thickness: 1,
    color: rgb(0.82, 0.85, 0.9),
  });
  y -= 20;

  const metaLines = [
    `Ministry / Department: ${params.ministryOrDept}`,
    `State / Union Territory: ${params.stateUt}   |   Category: ${params.applicantCategory}`,
    `Applicant Name: ${params.applicantName || 'Not Specified'}`,
    `Official Submission Portal: ${params.officialPortal || 'myscheme.gov.in'}`,
    `Compiled Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}`,
  ];

  for (const line of metaLines) {
    indexPage.drawText(sanitizePdfText(line), {
      x: margin,
      y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.2, 0.25, 0.33),
    });
    y -= 15;
  }

  y -= 14;
  indexPage.drawText(
    `INCLUDED REQUIRED DOCUMENTS (ARRANGED IN OFFICIAL ORDER — ${params.arrangedFiles.length} FILES)`,
    {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    }
  );
  y -= 18;

  for (let i = 0; i < params.arrangedFiles.length; i++) {
    const item = params.arrangedFiles[i];
    if (y < 140) break;
    const seq = String(i + 1).padStart(2, '0');
    const heading = `${seq}. ${item.matchedRequirementName || item.detectedDocType}`;
    indexPage.drawText(sanitizePdfText(heading).slice(0, 82), {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 13;
    const sub = `Detected: ${item.detectedDocType}  |  Source file: ${item.originalFileName}`;
    indexPage.drawText(sanitizePdfText(sub).slice(0, 92), {
      x: margin + 18,
      y,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.39, 0.45, 0.55),
    });
    y -= 18;
  }

  y -= 10;
  indexPage.drawText(
    `Unnecessary / non-required files excluded automatically: ${params.excludedCount}`,
    {
      x: margin,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.39, 0.45, 0.55),
    }
  );
  y -= 18;

  if (params.missingDocs.length > 0 && y > 90) {
    indexPage.drawText('STILL MISSING MANDATORY DOCUMENTS (ATTACH BEFORE SUBMISSION):', {
      x: margin,
      y,
      size: 9.5,
      font: fontBold,
      color: rgb(0.72, 0.11, 0.11),
    });
    y -= 15;
    for (const missing of params.missingDocs.slice(0, 6)) {
      if (y < 60) break;
      indexPage.drawText(sanitizePdfText(`- ${missing}`).slice(0, 88), {
        x: margin + 10,
        y,
        size: 9,
        font: fontRegular,
        color: rgb(0.72, 0.11, 0.11),
      });
      y -= 13;
    }
  }

  // Append ONLY the AI-selected required files in exact arranged order!
  for (let i = 0; i < params.arrangedFiles.length; i++) {
    const decision = params.arrangedFiles[i];
    const localFile = params.uploadedFiles[decision.fileIndex];
    if (!localFile) continue;

    const bytes = new Uint8Array(await localFile.file.arrayBuffer());
    const seq = String(i + 1).padStart(2, '0');

    if (localFile.mimeType === 'application/pdf') {
      try {
        const srcPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copiedPages = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
        for (const p of copiedPages) {
          outPdf.addPage(p);
        }
      } catch {
        // If a PDF is corrupted or strictly encrypted, place a clear reference note page
        const fallbackPage = outPdf.addPage([A4_WIDTH, A4_HEIGHT]);
        fallbackPage.drawText(
          sanitizePdfText(`${seq}. ${decision.matchedRequirementName || decision.detectedDocType}`),
          { x: margin, y: A4_HEIGHT - 80, size: 14, font: fontBold, color: rgb(0.06, 0.09, 0.16) }
        );
        fallbackPage.drawText(
          sanitizePdfText(`Could not merge encrypted PDF "${localFile.fileName}". Attach original PDF directly.`),
          { x: margin, y: A4_HEIGHT - 108, size: 10, font: fontRegular, color: rgb(0.4, 0.45, 0.55) }
        );
      }
    } else {
      const page = outPdf.addPage([A4_WIDTH, A4_HEIGHT]);
      // Header bar indicating exact Indian Govt sequence number
      const headerLabel = `${seq}. ${decision.matchedRequirementName || decision.detectedDocType} (${decision.detectedDocType})`;
      page.drawText(sanitizePdfText(headerLabel).slice(0, 88), {
        x: margin,
        y: A4_HEIGHT - 36,
        size: 9.5,
        font: fontBold,
        color: rgb(0.11, 0.31, 0.85),
      });
      page.drawLine({
        start: { x: margin, y: A4_HEIGHT - 44 },
        end: { x: A4_WIDTH - margin, y: A4_HEIGHT - 44 },
        thickness: 0.75,
        color: rgb(0.85, 0.88, 0.92),
      });

      const img =
        localFile.mimeType === 'image/jpeg'
          ? await outPdf.embedJpg(bytes)
          : localFile.mimeType === 'image/png'
            ? await outPdf.embedPng(bytes)
            : await outPdf.embedPng(await convertWebpToPngBytes(localFile.file));

      const maxImgW = A4_WIDTH - margin * 2;
      const maxImgH = A4_HEIGHT - 110;
      const scale = Math.min(maxImgW / img.width, maxImgH / img.height, 1);
      const drawW = img.width * scale;
      const drawH = img.height * scale;

      page.drawImage(img, {
        x: (A4_WIDTH - drawW) / 2,
        y: A4_HEIGHT - 60 - drawH,
        width: drawW,
        height: drawH,
      });
    }
  }

  const finalBytes = await outPdf.save();
  const blob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const safeName = params.schemeTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName || 'indian-govt-scheme'}-arranged-documents.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
