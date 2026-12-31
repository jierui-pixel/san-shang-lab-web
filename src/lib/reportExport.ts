/**
 * 导出长图与 PDF：把报告模型画到离屏画布，再下载成 PNG 或 A4 分页的 PDF。
 */
import { A4, buildPdf } from './pdfBuild';
import { drawReport, measureHeight, type ReportModel } from './reportDraw';

const W = 340;
const SCALE = 3;
const BOTTOM_PAD = 40;
const PAGE_FILL = '#F7FCF9';

function renderCanvas(model: ReportModel): HTMLCanvasElement {
  const scratch = document.createElement('canvas').getContext('2d');
  if (!scratch) throw new Error('浏览器不支持画布导出');
  const H = measureHeight(scratch, W, model) + BOTTOM_PAD;
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持画布导出');
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawReport(ctx, W, H, model);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败，请重试。'))), type, quality);
  });
}

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportLongImage(model: ReportModel, fileName: string): Promise<void> {
  const canvas = renderCanvas(model);
  download(await toBlob(canvas, 'image/png'), `${fileName}.png`);
}

/** 找分页切点：按 A4 比例均分，切点落在没有文字的空白行上。 */
function findCuts(canvas: HTMLCanvasElement, pageHeight: number): number[] {
  const H = canvas.height;
  if (H <= pageHeight) return [0, H];
  const count = Math.ceil(H / pageHeight);
  const step = H / count;
  const ctx = canvas.getContext('2d')!;
  const x0 = 28 * SCALE;
  const colWidth = (W - 56) * SCALE;
  const band = 5 * SCALE;
  const minGap = 40 * SCALE;

  const isBlank = (y: number): boolean => {
    if (y - band < 0 || y + band >= H) return false;
    const data = ctx.getImageData(x0, y - band, colWidth, band * 2 + 1).data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 236 || data[i + 1] < 236 || data[i + 2] < 236) return false;
    }
    return true;
  };

  const cuts = [0];
  for (let i = 1; i < count; i += 1) {
    const ideal = Math.round(i * step);
    let best = ideal;
    for (let d = 0; d <= 70 * SCALE; d += 1) {
      const found = [ideal - d, ideal + d].find((y) => y > cuts[cuts.length - 1] + minGap && y < H - minGap && isBlank(y));
      if (found !== undefined) {
        best = found;
        break;
      }
    }
    cuts.push(best);
  }
  cuts.push(H);
  return cuts;
}

export async function exportReportPdf(model: ReportModel, fileName: string): Promise<void> {
  const canvas = renderCanvas(model);
  const pageHeight = Math.round((canvas.width * A4.height) / A4.width);
  const cuts = findCuts(canvas, pageHeight);
  const pages = [];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const top = cuts[i];
    const height = cuts[i + 1] - top;
    const page = document.createElement('canvas');
    page.width = canvas.width;
    page.height = pageHeight;
    const ctx = page.getContext('2d')!;
    ctx.fillStyle = PAGE_FILL;
    ctx.fillRect(0, 0, page.width, page.height);
    ctx.drawImage(canvas, 0, top, canvas.width, height, 0, 0, canvas.width, height);
    const blob = await toBlob(page, 'image/jpeg', 0.92);
    pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: page.width, height: page.height });
  }
  const pdf = buildPdf(pages, A4.width, A4.height);
  download(new Blob([pdf.bytes.slice()], { type: 'application/pdf' }), `${fileName}.pdf`);
}
