/**
 * 极简 PDF 组装器：移植自小程序 lib/pdf-build.js。
 * 每页一张 JPEG，直接用 /DCTDecode 嵌入，不解码重编码；内容流只把图片铺满整页。
 */

export interface PdfPageImage {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export const A4 = { width: 595, height: 842 };

function strBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  chunks.forEach((chunk) => {
    total += chunk.length;
  });
  const out = new Uint8Array(total);
  let offset = 0;
  chunks.forEach((chunk) => {
    out.set(chunk, offset);
    offset += chunk.length;
  });
  return out;
}

/** 补齐 10 位、右对齐的 xref 偏移量 */
function padOffset(value: number): string {
  let text = String(value);
  while (text.length < 10) text = `0${text}`;
  return text;
}

export function buildPdf(
  images: PdfPageImage[],
  pageWidth: number = A4.width,
  pageHeight: number = A4.height
): { bytes: Uint8Array; pageCount: number } {
  const list = (images || []).filter((img) => img && img.bytes && img.bytes.length && img.width > 0 && img.height > 0);
  if (!list.length) throw new Error('PDF 需要至少一张页面图片');

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const push = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };

  const beginObject = (number: number) => {
    offsets[number] = cursor;
    push(strBytes(`${number} 0 obj\n`));
  };

  const endObject = () => {
    push(strBytes('\nendobj\n'));
  };

  // 文件头（第二行带 4 个高位字节，通知阅读器按二进制处理）
  push(strBytes('%PDF-1.4\n'));
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageCount = list.length;
  const pageObj: number[] = [];
  const contentObj: number[] = [];
  const imageObj: number[] = [];
  for (let i = 0; i < pageCount; i += 1) {
    pageObj.push(3 + i * 3);
    contentObj.push(4 + i * 3);
    imageObj.push(5 + i * 3);
  }

  // 1. 目录
  beginObject(1);
  push(strBytes('<< /Type /Catalog /Pages 2 0 R >>'));
  endObject();

  // 2. 页面树
  beginObject(2);
  const kids = pageObj.map((num) => `${num} 0 R`).join(' ');
  push(strBytes(`<< /Type /Pages /Count ${pageCount} /Kids [${kids}] >>`));
  endObject();

  // 3. 每页三个对象：Page、Contents、Image
  list.forEach((image, index) => {
    const pageNumber = pageObj[index];
    const contentNumber = contentObj[index];
    const imageNumber = imageObj[index];

    beginObject(pageNumber);
    push(
      strBytes(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}]` +
          ` /Resources << /XObject << /Im0 ${imageNumber} 0 R >> >>` +
          ` /Contents ${contentNumber} 0 R >>`
      )
    );
    endObject();

    const stream = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\n`;
    beginObject(contentNumber);
    push(strBytes(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`));
    endObject();

    beginObject(imageNumber);
    push(
      strBytes(
        `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height}` +
          ` /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`
      )
    );
    push(image.bytes);
    push(strBytes('\nendstream'));
    endObject();
  });

  // 4. 交叉引用表
  const objectCount = 2 + pageCount * 3;
  const xrefOffset = cursor;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= objectCount; n += 1) {
    xref += `${padOffset(offsets[n] || 0)} 00000 n \n`;
  }
  push(strBytes(xref));

  // 5. 文件尾
  push(strBytes(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`));

  return { bytes: concatBytes(chunks), pageCount };
}
