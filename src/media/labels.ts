import {PDFDocument, PDFFont, PDFPage, StandardFonts, rgb} from 'pdf-lib';
import QRCode from 'qrcode';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import {encode} from 'base64-arraybuffer';
import {InteractionManager} from 'react-native';

const MM_TO_PT = 72 / 25.4;
const A4_W = 595.28;
const A4_H = 841.89;
const SINGLE_SIDE = 100 * MM_TO_PT;
const A4_MARGIN = 10 * MM_TO_PT;
const CELL_W = 90 * MM_TO_PT;
const CELL_H = 90 * MM_TO_PT;
const GUTTER = 5 * MM_TO_PT;
const COLS = 2;
const ROWS = 3;
const PER_PAGE = COLS * ROWS;

export type RackForLabel = {
  code: string;
  qrToken: string;
  zone?: string | null;
  note?: string | null;
  archivedAt?: string | null;
};

export type GodownInfo = {
  name: string;
  slug: string;
};

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function godownSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'godown';
}

function headerDate(): string {
  const d = new Date();
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const day = String(d.getDate()).padStart(2, '0');
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function qrMatrix(text: string): boolean[][] {
  const qr = QRCode.create(text, {errorCorrectionLevel: 'M'}) as unknown as {
    modules: {size: number; data: ArrayLike<number>};
  };
  const size: number = qr.modules.size;
  const data: ArrayLike<number> = qr.modules.data;
  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(!!data[r * size + c]);
    }
    matrix.push(row);
  }
  return matrix;
}

export function drawQr(
  page: PDFPage,
  matrix: boolean[][],
  x: number,
  y: number,
  sizePt: number,
): void {
  const n = matrix.length;
  const total = n + 8;
  const mod = sizePt / total;
  page.drawRectangle({
    x,
    y,
    width: sizePt,
    height: sizePt,
    color: rgb(1, 1, 1),
  });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!matrix[r][c]) {
        continue;
      }
      page.drawRectangle({
        x: x + (4 + c) * mod,
        y: y + (4 + (n - 1 - r)) * mod,
        width: mod,
        height: mod,
        color: rgb(0, 0, 0),
      });
    }
  }
}

const centerX = (cx: number, font: PDFFont, text: string, size: number): number =>
  cx - font.widthOfTextAtSize(text, size) / 2;

type LabelFonts = {regular: PDFFont; bold: PDFFont};

async function labelFonts(pdfDoc: PDFDocument): Promise<LabelFonts> {
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  return {regular, bold};
}

function drawLabelBody(
  page: PDFPage,
  fonts: LabelFonts,
  rack: RackForLabel,
  godownName: string,
  ox: number,
  oy: number,
  cellW: number,
  cellH: number,
  qrMm: number,
  codePt: number,
  withFooter: boolean,
): void {
  const black = rgb(0, 0, 0);
  const grey = rgb(0.38, 0.36, 0.36);
  const faint = rgb(0.73, 0.71, 0.71);
  const cx = ox + cellW / 2;
  const qrSize = qrMm * MM_TO_PT;
  const qrX = cx - qrSize / 2;
  const qrTop = oy + cellH - 10 * MM_TO_PT;
  const qrY = qrTop - qrSize;
  const matrix = qrMatrix(`ARR-RACK:${rack.qrToken}`);
  drawQr(page, matrix, qrX, qrY, qrSize);

  let cursor = qrY - 4 * MM_TO_PT;
  const code = rack.code;
  cursor -= codePt;
  page.drawText(code, {
    x: centerX(cx, fonts.bold, code, codePt),
    y: cursor,
    size: codePt,
    font: fonts.bold,
    color: black,
  });

  const zone = rack.zone || '';
  if (zone) {
    cursor -= 3 * MM_TO_PT + 11;
    page.drawText(zone, {
      x: centerX(cx, fonts.regular, zone, 11),
      y: cursor,
      size: 11,
      font: fonts.regular,
      color: black,
    });
  }

  cursor -= 3 * MM_TO_PT + 9;
  page.drawText(godownName, {
    x: centerX(cx, fonts.regular, godownName, 9),
    y: cursor,
    size: 9,
    font: fonts.regular,
    color: grey,
  });

  if (withFooter) {
    const footer = 'ARR-RACK';
    const footerSize = 7;
    const tracking = 2;
    const advances = [...footer].map(ch =>
      fonts.regular.widthOfTextAtSize(ch, footerSize),
    );
    const totalW =
      advances.reduce((a, b) => a + b, 0) + tracking * (footer.length - 1);
    let fx = cx - totalW / 2;
    [...footer].forEach((ch, i) => {
      page.drawText(ch, {
        x: fx,
        y: oy + 4,
        size: footerSize,
        font: fonts.regular,
        color: faint,
      });
      fx += advances[i] + tracking;
    });
  }
}

export async function buildSingleLabelPdf(
  rack: RackForLabel,
  godownName: string,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fonts = await labelFonts(pdfDoc);
  const page = pdfDoc.addPage([SINGLE_SIDE, SINGLE_SIDE]);

  page.drawRectangle({
    x: 4,
    y: 4,
    width: SINGLE_SIDE - 8,
    height: SINGLE_SIDE - 8,
    borderWidth: 1,
    borderColor: rgb(0, 0, 0),
  });

  drawLabelBody(page, fonts, rack, godownName, 0, 0, SINGLE_SIDE, SINGLE_SIDE, 60, 28, true);

  return pdfDoc.save();
}

export function sortRacksForSheet(racks: RackForLabel[]): RackForLabel[] {
  return [...racks]
    .filter(r => !r.archivedAt)
    .sort((a, b) => {
      const za = a.zone || '';
      const zb = b.zone || '';
      if (za !== zb) {
        return za.localeCompare(zb);
      }
      return a.code.localeCompare(b.code);
    });
}

function drawCutMarks(page: PDFPage, x: number, y: number): void {
  const len = 4;
  const c = rgb(0.4, 0.4, 0.4);
  const h = (sx: number, sy: number, ex: number, ey: number) =>
    page.drawLine({start: {x: sx, y: sy}, end: {x: ex, y: ey}, thickness: 0.5, color: c});
  h(x, y + CELL_H, x + len, y + CELL_H);
  h(x, y + CELL_H, x, y + CELL_H - len);
  h(x + CELL_W, y + CELL_H, x + CELL_W - len, y + CELL_H);
  h(x + CELL_W, y + CELL_H, x + CELL_W, y + CELL_H - len);
  h(x, y, x + len, y);
  h(x, y, x, y + len);
  h(x + CELL_W, y, x + CELL_W - len, y);
  h(x + CELL_W, y, x + CELL_W, y + len);
}

export async function buildLabelSheetPdf(
  racks: RackForLabel[],
  godownName: string,
): Promise<Uint8Array> {
  const sorted = sortRacksForSheet(racks);
  if (sorted.length === 0) {
    throw new Error('No racks to print');
  }

  const pdfDoc = await PDFDocument.create();
  const fonts = await labelFonts(pdfDoc);
  const totalPages = Math.ceil(sorted.length / PER_PAGE);

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const page = pdfDoc.addPage([A4_W, A4_H]);
    const pageNum = pageIdx + 1;

    page.drawText(`Rack labels \u00B7 ${godownName} \u00B7 ${headerDate()}`, {
      x: A4_MARGIN,
      y: A4_H - A4_MARGIN - 2,
      size: 9,
      font: fonts.regular,
      color: rgb(0, 0, 0),
    });

    const foot = `page ${pageNum} of ${totalPages}`;
    page.drawText(foot, {
      x: A4_W - A4_MARGIN - fonts.regular.widthOfTextAtSize(foot, 9),
      y: A4_MARGIN - 12,
      size: 9,
      font: fonts.regular,
      color: rgb(0.38, 0.36, 0.36),
    });

    const contentTop = A4_H - A4_MARGIN - 16;
    const pageRacks = sorted.slice(pageIdx * PER_PAGE, pageIdx * PER_PAGE + PER_PAGE);
    for (let i = 0; i < pageRacks.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const cellX = A4_MARGIN + col * (CELL_W + GUTTER);
      const cellTop = contentTop - row * (CELL_H + GUTTER);
      const cellY = cellTop - CELL_H;

      page.drawRectangle({
        x: cellX,
        y: cellY,
        width: CELL_W,
        height: CELL_H,
        borderWidth: 0.5,
        borderColor: rgb(0.8, 0.8, 0.8),
      });
      drawCutMarks(page, cellX, cellY);

      drawLabelBody(
        page,
        fonts,
        pageRacks[i],
        godownName,
        cellX,
        cellY,
        CELL_W,
        CELL_H,
        54,
        24,
        false,
      );
    }
  }

  return pdfDoc.save();
}

export async function savePdf(bytes: Uint8Array, filename: string): Promise<string> {
  const base64 = encode(bytes.buffer as ArrayBuffer);
  const path = `${RNFS.CachesDirectoryPath}/${filename}`;
  await RNFS.writeFile(path, base64, 'base64');
  return path;
}

export async function sharePdf(path: string, title: string): Promise<'shared' | 'cancelled'> {
  try {
    const result = await Share.open({
      url: `file://${path}`,
      type: 'application/pdf',
      filename: path.split('/').pop(),
      title,
      failOnCancel: false,
    });
    // @ts-expect-error - Share.open result type is not correctly typed
    return result.dismissedAction === 'dismissed' || result.action === 'dismissedAction'
      ? 'cancelled'
      : 'shared';
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    throw new Error(`Could not share: ${msg}`);
  }
}

export const generateAndShareSingleLabel = async (
  rack: RackForLabel,
  godownName: string,
): Promise<'shared' | 'cancelled'> => {
  const bytes = await buildSingleLabelPdf(rack, godownName);
  const filename = `rack-label-${sanitizeFilename(rack.code)}.pdf`;
  const path = await savePdf(bytes, filename);
  return sharePdf(path, `Rack label ${rack.code}`);
};

export async function generateAndShareLabelSheet(
  racks: RackForLabel[],
  godownInfo: GodownInfo,
): Promise<'shared' | 'cancelled'> {
  await InteractionManager.runAfterInteractions();
  const bytes = await buildLabelSheetPdf(racks, godownInfo.name);
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename = `rack-labels-${sanitizeFilename(godownInfo.slug)}-${dateStr}.pdf`;
  const path = await savePdf(bytes, filename);
  return sharePdf(path, 'Rack labels');
}
