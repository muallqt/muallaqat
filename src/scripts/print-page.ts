// صفحة الطباعة: ترسم أوراق A4 للوحات الطلب.
// المتجر يلصق رسالة الطلب المنسوخة من واتساب، فتُقرأ منها اللوحات (src/lib/order-message-parse.js).
// الصور الخاصة: المتجر يضغط على خانتها ويختار الصورة من جهازه (لا تُرفع لأي مكان).
// زر «طباعة» يفتح نافذة الطباعة، وزر «حفظ PDF» يحمّل ملفاً جاهزاً مباشرة.
import settings from '../config/settings.json';
import { findBoard } from '../lib/fill.js';
import { sortCodes } from '../lib/image-code.js';
import { designPieces, freeSmallSlots, layoutPieces, pickFillers } from '../lib/print-layout.js';
import { encodeDesign } from '../lib/share-link.js';
import { parseOrderMessage } from '../lib/order-message-parse.js';
import { readPrintBoards } from '../lib/print-link.js';
import { cloneTemplate, requireElement } from './dom';
import { savePdf, type PdfCell } from './print-pdf';

type Piece = { code?: string; own?: boolean; bonus?: boolean; size: string; ownIndex?: number; ownKey?: string };
type Placement = { x: number; y: number; width: number; height: number; rotate: boolean; piece: Piece };

const sizeNames: Record<string, string> = Object.fromEntries(settings.sizes.map((size) => [size.id, size.name]));

function describe(pieces: Piece[]) {
  const counts = settings.sizes
    .map((size) => ({ name: size.name, count: pieces.filter((piece) => piece.size === size.id && !piece.bonus).length }))
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.count} ${entry.name}`);
  const own = pieces.filter((piece) => piece.own).length;
  const bonus = pieces.filter((piece) => piece.bonus).length;
  return `${counts.join('، ')}${own ? ` (منها ${own} صور خاصة)` : ''}${bonus ? ` + ${bonus} صور صغيرة هدية` : ''}`;
}

/** الصور الخاصة المختارة تبقى عند إعادة الرسم (مثلاً عند تشغيل/إيقاف صور الهدية) */
const ownImages = new Map<string, string>();

function renderCell(place: Placement, images: Record<string, string>, pdfCells: PdfCell[]) {
  const cell = document.createElement('div');
  cell.className = `cell${place.rotate ? ' cell--rotate' : ''}`;
  cell.style.cssText = `left:${place.x}em;top:${place.y}em;width:${place.width}em;height:${place.height}em;--w:${place.width}em;--h:${place.height}em`;

  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';

  if (place.piece.own) {
    // خانة صورة خاصة: زر يفتح اختيار ملف من الجهاز
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cell__own';
    const label = document.createElement('strong');
    label.textContent = `صورة خاصة (${sizeNames[place.piece.size]})`;
    const hint = document.createElement('span');
    hint.textContent = 'اضغط لاختيار الصورة من جهازك';
    button.append(label, hint);
    button.addEventListener('click', () => input.click());
    const key = place.piece.ownKey!;
    const show = (url: string) => {
      image.src = url;
      cell.classList.add('cell--filled');
    };
    if (ownImages.has(key)) show(ownImages.get(key)!);
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file || !file.type.startsWith('image/')) return;
      const old = ownImages.get(key);
      if (old) URL.revokeObjectURL(old);
      const url = URL.createObjectURL(file);
      ownImages.set(key, url);
      show(url);
    });
    // الضغط على صورة خاصة مختارة يسمح بتغييرها
    image.addEventListener('click', () => input.click());
    cell.append(image, button, input);
  } else {
    image.src = images[place.piece.code!] ?? '';
    image.title = place.piece.code!; // يظهر عند الوقوف على الصورة فقط، ولا يُطبع
    cell.append(image);
    if (place.piece.bonus) {
      // علامة على الشاشة فقط (لا تُطبع ولا تدخل ملف PDF)
      cell.classList.add('cell--bonus');
      const badge = document.createElement('span');
      badge.className = 'cell__bonus';
      badge.textContent = 'هدية';
      cell.append(badge);
    }
  }
  pdfCells.push({ x: place.x, y: place.y, width: place.width, height: place.height, rotate: place.rotate, image });
  return cell;
}

type PrintBoard = { title: string; design: { boardId: string | null; items: Record<string, string>; ownPhotos: Record<string, number> }; missing?: number };

export function startPrintPage() {
  const data = JSON.parse(requireElement('#print-data').textContent || '{}') as { images: Record<string, string> };
  const images = data.images ?? {};
  const knownCodes = new Set(Object.keys(images));

  const form = requireElement<HTMLFormElement>('[data-paste-form]');
  const textArea = requireElement<HTMLTextAreaElement>('[data-order-text]');
  const pasteMessage = requireElement('[data-paste-message]');
  const result = requireElement('[data-result]');
  const boardsRoot = requireElement('[data-boards]');
  const warning = requireElement('[data-warning]');
  const actions = requireElement('[data-actions]');
  const pdfButton = requireElement<HTMLButtonElement>('[data-save-pdf]');

  const fillToggle = requireElement<HTMLInputElement>('[data-fill-toggle]');
  const fillerPool = Object.keys(images).filter((code) => settings.printFillerCategories.some((category) => code.startsWith(`${category}-`)));
  if (!fillerPool.length) requireElement('[data-fill-option]').hidden = true;

  let pdfPages: PdfCell[][] = [];
  let fileTitle = '';
  let currentBoards: PrintBoard[] = [];

  function boardPieces(board: PrintBoard, boardIndex: number) {
    const pieces: Piece[] = designPieces(board.design, sortCodes(Object.keys(board.design.items), settings.categories));
    for (const piece of pieces) if (piece.own) piece.ownKey = `${boardIndex}:${piece.size}:${piece.ownIndex}`;
    if (fillToggle.checked && fillerPool.length) {
      const seed = `${board.title}|${encodeDesign(board.design)}`;
      pieces.push(...pickFillers(fillerPool, new Set(Object.keys(board.design.items)), freeSmallSlots(pieces), seed));
    }
    return pieces;
  }

  function render(boards: PrintBoard[]) {
    currentBoards = boards;
    pdfPages = [];
    boardsRoot.replaceChildren();
    let sheetNumber = 0;
    for (const [boardIndex, board] of boards.entries()) {
      const section = cloneTemplate<HTMLElement>('print-board-template');
      const pieces = boardPieces(board, boardIndex);
      const pages = layoutPieces(pieces) as Placement[][];
      const boardInfo = findBoard(board.design.boardId, settings);

      requireElement('[data-board-title]', section).textContent = board.title;
      requireElement('[data-board-summary]', section).textContent =
        `${boardInfo?.name ?? 'لوحة'} · ${describe(pieces)} · ${pages.length} ${pages.length === 1 ? 'ورقة' : 'أوراق'}`;

      const sheets = requireElement('[data-board-sheets]', section);
      for (const page of pages) {
        const sheet = document.createElement('div');
        sheet.className = 'sheet';
        const number = document.createElement('span');
        number.className = 'sheet__number';
        number.textContent = String(++sheetNumber);
        const pdfCells: PdfCell[] = [];
        sheet.append(number, ...page.map((place) => renderCell(place, images, pdfCells)));
        pdfPages.push(pdfCells);
        sheets.append(sheet);
      }
      boardsRoot.append(section);
    }

    const missing = boards.reduce((sum, board) => sum + (board.missing ?? 0), 0);
    warning.hidden = missing === 0;
    warning.textContent = `تنبيه: ${missing} من الصور المذكورة في الرسالة غير موجودة في المكتبة (رمز خطأ أو صورة حُذفت)، فلم تُضف للأوراق.`;
    fileTitle = boards.map((board) => board.title).join(' - ').replace(/[\\/:*?"<>|]/g, '').slice(0, 60);
    form.hidden = true;
    result.hidden = false;
    actions.hidden = false;
  }

  fillToggle.addEventListener('change', () => {
    if (currentBoards.length) render(currentBoards);
  });

  function reset() {
    for (const url of ownImages.values()) URL.revokeObjectURL(url);
    ownImages.clear();
    currentBoards = [];
    boardsRoot.replaceChildren();
    pdfPages = [];
    textArea.value = '';
    pasteMessage.textContent = '';
    result.hidden = true;
    actions.hidden = true;
    form.hidden = false;
    textArea.focus();
  }

  function fromText(text: string) {
    const boards = parseOrderMessage(text, settings, knownCodes);
    if (!boards.length) {
      pasteMessage.textContent = 'ما لقيت صور في هذا النص. تأكد أنك نسخت رسالة الطلب كاملة كما وصلت من الموقع.';
      return;
    }
    pasteMessage.textContent = '';
    render(boards);
    window.scrollTo({ top: 0 });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    fromText(textArea.value);
  });
  requireElement('[data-paste-clipboard]').addEventListener('click', async () => {
    try {
      textArea.value = await navigator.clipboard.readText();
      fromText(textArea.value);
    } catch {
      pasteMessage.textContent = 'المتصفح ما سمح بالقراءة من الحافظة. الصق يدوياً في المربع (اضغط مطولاً ← لصق).';
    }
  });
  requireElement('[data-new-order]').addEventListener('click', reset);
  requireElement('[data-print]').addEventListener('click', () => window.print());
  pdfButton.addEventListener('click', async () => {
    const label = pdfButton.textContent;
    pdfButton.disabled = true;
    pdfButton.textContent = 'جاري تجهيز الملف…';
    try {
      await savePdf(pdfPages, `معلقات - ${fileTitle || 'طلب'}`);
    } catch (error) {
      console.error(error);
      alert('تعذّر تجهيز ملف PDF. جرّب زر «طباعة» واختر «حفظ كـ PDF».');
    } finally {
      pdfButton.disabled = false;
      pdfButton.textContent = label;
    }
  });

  // روابط الطباعة القديمة (قبل لصق الرسالة) ما زالت تعمل
  const fromLink = readPrintBoards(new URLSearchParams(location.search), settings, knownCodes);
  if (fromLink.length) render(fromLink);
}
