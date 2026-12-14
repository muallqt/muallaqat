// زر «حفظ PDF»: يبني ملف PDF بمقاس A4 مباشرة في المتصفح (بدون نافذة الطباعة) ويحمّله.
// كل صورة تُقص وتُدار (للحجم الوسط) على لوحة رسم بدقة ~200 نقطة/إنش ثم توضع في مكانها بالمليمتر.
import { PAGE } from '../lib/print-layout.js';

export type PdfCell = { x: number; y: number; width: number; height: number; rotate: boolean; image: HTMLImageElement };

/** بكسل لكل مليمتر (8 ≈ 200dpi، كافية لصور المكتبة) */
const PX_PER_MM = 8;

async function ready(image: HTMLImageElement) {
  if (!image.getAttribute('src')) return false;
  if (!image.complete) await new Promise((resolve) => image.addEventListener('load', resolve, { once: true }));
  try {
    await image.decode();
  } catch {
    /* الصورة جاهزة أو تالفة؛ نفحص أبعادها بالأسفل */
  }
  return image.naturalWidth > 0;
}

/** الصورة مقصوصة لتملأ الخانة (ومدارة 90° للحجم الوسط) ← JPEG */
function cellToJpeg(cell: PdfCell) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cell.width * PX_PER_MM);
  canvas.height = Math.round(cell.height * PX_PER_MM);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  if (cell.rotate) context.rotate(Math.PI / 2);
  const boxWidth = cell.rotate ? canvas.height : canvas.width;
  const boxHeight = cell.rotate ? canvas.width : canvas.height;
  const { naturalWidth: w, naturalHeight: h } = cell.image;
  const scale = Math.max(boxWidth / w, boxHeight / h);
  context.drawImage(cell.image, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
  return canvas.toDataURL('image/jpeg', 0.92);
}

export async function savePdf(pages: PdfCell[][], fileName: string) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  for (let index = 0; index < pages.length; index++) {
    if (index > 0) pdf.addPage('a4', 'portrait');
    for (const cell of pages[index]) {
      if (!(await ready(cell.image))) continue; // خانة صورة خاصة لم تُختر بعد ← تبقى فارغة
      pdf.addImage(cellToJpeg(cell), 'JPEG', cell.x, cell.y, cell.width, cell.height, undefined, 'FAST');
    }
  }
  pdf.setProperties({ title: fileName });
  pdf.save(`${fileName}.pdf`);
}

export const PDF_PAGE = PAGE;
