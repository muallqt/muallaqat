// التفاعل في الصفحة: اختيار اللوحة والصور، مؤشر الامتلاء، الملخص، وحفظ الاختيارات ورسالة واتساب.
import settings from '../config/settings.json';
import {
  emptyState,
  computeFill,
  fillStatus,
  canApply,
  isOver,
  countPieces,
  countOwn,
  formatNumber,
  sortCodes,
  buildMessage,
  buildWhatsAppUrl,
  sanitizeState,
} from '../lib/order.js';

type State = {
  board: string | null;
  items: Record<string, string>;
  own: Record<string, number>;
  name: string;
  notes: string;
};

const STORAGE_KEY = 'muallaqat:order:v1';
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel));

const sizeById = Object.fromEntries(settings.sizes.map((s) => [s.id, s]));
const boardById = Object.fromEntries(settings.boards.map((b) => [b.id, b]));
const cards = $$<HTMLButtonElement>('.card[data-id]');
const cardById = new Map(cards.map((c) => [c.dataset.id!, c]));
const knownIds = new Set(cardById.keys());

// ===== الحفظ والاسترجاع =====
function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return sanitizeState(raw ? JSON.parse(raw) : null, settings, knownIds) as State;
  } catch {
    return emptyState() as State;
  }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* التخزين غير متاح — لا مشكلة */
  }
}

let state: State = load();
const clone = (s: State): State => ({ ...s, items: { ...s.items }, own: { ...s.own } });

/** يطبّق تغييراً إذا لم يتجاوز الحد الأقصى، ويرجع true عند النجاح */
function commit(next: State, opts: { force?: boolean } = {}): boolean {
  if (!opts.force && !canApply(state, next, settings)) return false;
  state = next;
  save();
  render();
  return true;
}

// ===== رسالة قصيرة =====
const toastEl = $('#toast')!;
let toastTimer = 0;
function toast(msg: string, warn = false) {
  toastEl.textContent = msg;
  toastEl.classList.toggle('warn', warn);
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), warn ? 3800 : 2200);
}

// ===== الرسم =====
const pct = (n: number | null) => (n == null ? '—' : `${Math.round(n)}%`);
const priceText = () => {
  const b = state.board ? boardById[state.board] : null;
  return b ? `${formatNumber(b.price)} ${settings.currency}` : '—';
};

function bind(name: string, value: string) {
  $$(`[data-bind="${name}"]`).forEach((el) => (el.textContent = value));
}

function render() {
  const fill = computeFill(state, settings);
  const status = fillStatus(fill, settings);
  const board = state.board ? boardById[state.board] : null;
  const pieces = countPieces(state);
  const libCount = Object.keys(state.items).length;
  const max = settings.maxFillPercent;

  // اختيار اللوحة
  $$<HTMLInputElement>('input[name="board"]').forEach((r) => (r.checked = r.value === state.board));

  // الملخص
  bind('board', board ? board.name : 'لم تختر بعد');
  bind('board-short', board ? board.name : 'اختر لوحة');
  bind('count', String(pieces));
  bind('count-long', String(pieces));
  bind('lib-count', String(libCount));
  bind('percent', pct(fill));
  bind('status', status.message);
  bind('price', priceText());
  bind('price-short', priceText());

  $$('.meter').forEach((m) => {
    m.dataset.level = status.level;
    const f = fill ?? 0;
    m.style.setProperty('--fill', `${Math.min(f, 100)}%`);
    m.style.setProperty('--bar', `${Math.min((f / max) * 100, 100)}%`);
    m.style.setProperty('--mark', `${(100 / max) * 100}%`);
  });
  $$('[data-bind="meter"]').forEach((el) => {
    el.setAttribute('aria-valuemax', String(max));
    el.setAttribute('aria-valuenow', String(Math.round(fill ?? 0)));
    el.setAttribute('aria-valuetext', `${pct(fill)} — ${status.message}`);
  });

  // البطاقات
  for (const [id, card] of cardById) {
    const size = state.items[id];
    card.setAttribute('aria-pressed', size ? 'true' : 'false');
    const sizeEl = $('.chosen-size', card);
    if (sizeEl) sizeEl.textContent = size ? sizeById[size].name : '';
    card.setAttribute(
      'aria-label',
      size ? `صورة ${id}، مختارة بحجم ${sizeById[size].name}. اضغط للتعديل أو الإزالة` : `صورة ${id}، اضغط لاختيار الحجم`,
    );
  }

  // عدد المختار في كل قسم
  const perCat: Record<string, number> = {};
  for (const id of Object.keys(state.items)) {
    const code = id.split('-')[0];
    perCat[code] = (perCat[code] || 0) + 1;
  }
  $$('[data-count-for]').forEach((el) => {
    const n = perCat[el.dataset.countFor!] || 0;
    el.textContent = String(n);
    el.hidden = n === 0;
    el.setAttribute('aria-label', `${n} مختارة`);
  });

  // الصور الخاصة
  for (const s of settings.sizes) {
    const v = $(`[data-own-val="${s.id}"]`);
    if (v) v.textContent = String(state.own[s.id] || 0);
  }

  // إظهار الشريط السفلي في الجوال
  updateBarVisibility();

  if (orderDialog.open) renderOrderDialog();
}

// ===== اختيار نوع اللوحة =====
function chooseBoard(id: string) {
  const next = clone(state);
  next.board = id;
  state = next; // تغيير اللوحة مسموح دائماً، ونُظهر تنبيهاً إذا صارت الصور أكبر من المساحة
  save();
  render();
  const fill = computeFill(state, settings);
  if (isOver(fill, settings)) toast('الصور المختارة أكبر من مساحة هذه اللوحة، صغّر بعضها أو أزل واحدة', true);
  else toast(`تم اختيار ${boardById[id].name}`);
}
$$<HTMLInputElement>('input[name="board"]').forEach((r) =>
  r.addEventListener('change', () => {
    if (r.checked) chooseBoard(r.value);
  }),
);

// ===== التبويبات =====
const tabs = $$<HTMLButtonElement>('[role="tab"]');
function selectTab(tab: HTMLButtonElement, focus = false) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls')!);
    if (panel) panel.hidden = !on;
  });
  if (focus) tab.focus();
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    // في الاتجاه من اليمين لليسار: السهم الأيسر = التالي
    let j = -1;
    if (e.key === 'ArrowLeft') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowRight') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j >= 0) {
      e.preventDefault();
      selectTab(tabs[j], true);
    }
  });
});

// ===== حوار اختيار الحجم =====
const sizeDialog = $<HTMLDialogElement>('#size-dialog')!;
const sdImg = $<HTMLImageElement>('#sd-img')!;
const sdCode = $('#sd-code')!;
const sdSizes = $('#sd-sizes')!;
const sdMsg = $('#sd-msg')!;
const sdRemove = $<HTMLButtonElement>('#sd-remove')!;
const sdBoardPick = $('#sd-board-pick')!;
const sdBoardGrid = $('#sd-board-grid')!;
let currentId: string | null = null;

// أزرار اختيار اللوحة داخل الحوار
for (const b of settings.boards) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sd-board-btn';
  btn.textContent = b.name;
  btn.addEventListener('click', () => {
    chooseBoard(b.id);
    renderSizeDialog();
    ($('.size-btn', sdSizes) as HTMLElement | null)?.focus();
  });
  sdBoardGrid.append(btn);
}

// أزرار الأحجام
const largest = Math.max(...settings.sizes.map((s) => s.heightCm));
for (const s of settings.sizes) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'size-btn';
  btn.dataset.size = s.id;
  const w = Math.round((s.widthCm / largest) * 34);
  const h = Math.round((s.heightCm / largest) * 34);
  btn.innerHTML = `
    <span class="sz-shape" style="width:${w}px;height:${h}px" aria-hidden="true"></span>
    <span><span class="sz-name">${s.name}</span><span class="sz-dims">${s.paper} · <bdi dir="ltr">${s.widthCm} × ${s.heightCm}</bdi> سم</span></span>
    <span class="sz-pct"></span>`;
  btn.addEventListener('click', () => pickSize(s.id));
  sdSizes.append(btn);
}

function renderSizeDialog() {
  if (!currentId) return;
  const hasBoard = !!state.board;
  sdBoardPick.hidden = hasBoard;
  sdSizes.hidden = !hasBoard;
  const selected = state.items[currentId];
  sdRemove.hidden = !selected;
  if (!hasBoard) {
    sdMsg.textContent = '';
    return;
  }
  const base = computeFill(state, settings) ?? 0;
  $$<HTMLButtonElement>('.size-btn', sdSizes).forEach((btn) => {
    const sizeId = btn.dataset.size!;
    const next = clone(state);
    next.items[currentId!] = sizeId;
    const after = computeFill(next, settings) ?? 0;
    const delta = after - base;
    const ok = canApply(state, next, settings);
    btn.setAttribute('aria-pressed', selected === sizeId ? 'true' : 'false');
    btn.setAttribute('aria-disabled', ok || selected === sizeId ? 'false' : 'true');
    const pctEl = $('.sz-pct', btn)!;
    pctEl.textContent = selected === sizeId ? '✓' : `${delta >= 0 ? '+' : '−'}${Math.abs(Math.round(delta))}%`;
    btn.setAttribute(
      'aria-label',
      `${sizeById[sizeId].name}، ${sizeById[sizeId].widthCm}×${sizeById[sizeId].heightCm} سم${selected === sizeId ? '، الحجم الحالي' : ''}${!ok && selected !== sizeId ? '، المساحة لا تكفي' : ''}`,
    );
  });
  const fill = computeFill(state, settings);
  sdMsg.textContent = isOver(fill, settings) ? 'لوحتك متجاوزة للمساحة، اختر حجماً أصغر أو أزل بعض الصور.' : '';
}

function openSizeDialog(id: string) {
  currentId = id;
  sdCode.textContent = id;
  const cardImg = $<HTMLImageElement>('img', cardById.get(id)!);
  sdImg.classList.remove('is-loaded');
  sdImg.onload = sdImg.onerror = () => sdImg.classList.add('is-loaded');
  sdImg.src = cardImg?.currentSrc || cardImg?.src || '';
  if (sdImg.complete && sdImg.naturalWidth) sdImg.classList.add('is-loaded');
  sdMsg.textContent = '';
  renderSizeDialog();
  sizeDialog.showModal();
}

function pickSize(sizeId: string) {
  if (!currentId) return;
  const prev = state.items[currentId];
  if (prev === sizeId) {
    sizeDialog.close();
    return;
  }
  const next = clone(state);
  next.items[currentId] = sizeId;
  if (!commit(next)) {
    sdMsg.textContent = 'لوحتك امتلأت! جرّب حجماً أصغر، أو صغّر بعض الصور المختارة لتفسح مكاناً.';
    return;
  }
  toast(prev ? `تم تغيير ${currentId} إلى ${sizeById[sizeId].name}` : `تمت إضافة ${currentId} (${sizeById[sizeId].name})`);
  sizeDialog.close();
}

sdRemove.addEventListener('click', () => {
  if (!currentId) return;
  const next = clone(state);
  delete next.items[currentId];
  commit(next, { force: true });
  toast(`تمت إزالة ${currentId}`);
  sizeDialog.close();
});

cards.forEach((card) => card.addEventListener('click', () => openSizeDialog(card.dataset.id!)));

sizeDialog.addEventListener('close', () => {
  if (sizeDialog.open) return; // أُعيد فتحه لصورة أخرى قبل وصول الحدث
  const id = currentId;
  currentId = null;
  if (id) cardById.get(id)?.focus({ preventScroll: true });
});

// ===== الصور الخاصة =====
const ownToggle = $<HTMLInputElement>('#own-toggle')!;
const ownSizes = $('#own-sizes')!;
const ownMsg = $('#own-msg')!;
ownToggle.checked = countOwn(state) > 0;
ownSizes.hidden = !ownToggle.checked;
ownToggle.addEventListener('change', () => {
  ownSizes.hidden = !ownToggle.checked;
  ownMsg.textContent = '';
  if (!ownToggle.checked && countOwn(state) > 0) {
    const next = clone(state);
    next.own = {};
    commit(next, { force: true });
  }
});
function changeOwn(sizeId: string, delta: number) {
  ownMsg.textContent = '';
  if (!state.board && delta > 0) {
    ownMsg.textContent = 'اختر نوع اللوحة أولاً حتى نحسب المساحة.';
    document.getElementById('boards')?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const next = clone(state);
  const v = Math.max(0, Math.min(99, (next.own[sizeId] || 0) + delta));
  if (v === 0) delete next.own[sizeId];
  else next.own[sizeId] = v;
  if (!commit(next)) {
    ownMsg.textContent = 'لا توجد مساحة كافية لصورة بهذا الحجم. جرّب حجماً أصغر أو صغّر بعض الصور.';
  }
}
$$<HTMLButtonElement>('[data-own-inc]').forEach((b) => b.addEventListener('click', () => changeOwn(b.dataset.ownInc!, 1)));
$$<HTMLButtonElement>('[data-own-dec]').forEach((b) => b.addEventListener('click', () => changeOwn(b.dataset.ownDec!, -1)));

// ===== ملخص الطلب =====
const orderDialog = $<HTMLDialogElement>('#order-dialog')!;
const odItems = $('#od-items')!;
const odOwn = $('#od-own')!;
const odName = $<HTMLInputElement>('#od-name')!;
const odNotes = $<HTMLTextAreaElement>('#od-notes')!;
const odSend = $<HTMLAnchorElement>('#od-send')!;
const odError = $('#od-error')!;

function orderProblem(): string {
  if (!state.board) return 'اختر نوع اللوحة أولاً.';
  if (countPieces(state) === 0) return 'اختر صورة واحدة على الأقل من المكتبة أو أضف صورك الخاصة.';
  if (isOver(computeFill(state, settings), settings)) return 'الصور أكبر من مساحة اللوحة، صغّر بعضها أو أزل واحدة قبل الإرسال.';
  return '';
}

function renderOrderDialog() {
  // قائمة الصور مع إمكانية تغيير الحجم أو الإزالة
  const ids = sortCodes(Object.keys(state.items), settings);
  odItems.replaceChildren();
  if (!ids.length) {
    const li = document.createElement('li');
    li.className = 'od-empty';
    li.textContent = 'لم تختر صوراً من المكتبة بعد.';
    odItems.append(li);
  }
  for (const id of ids) {
    const li = document.createElement('li');
    li.className = 'od-item';
    const code = document.createElement('span');
    code.className = 'od-code';
    code.textContent = id;
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', `حجم الصورة ${id}`);
    for (const s of settings.sizes) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = `${s.name} (${s.paper})`;
      o.selected = state.items[id] === s.id;
      sel.append(o);
    }
    sel.addEventListener('change', () => {
      const next = clone(state);
      next.items[id] = sel.value;
      if (!commit(next)) {
        sel.value = state.items[id];
        toast('المساحة لا تكفي لهذا الحجم، جرّب تصغير صورة أخرى أولاً', true);
      }
    });
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'icon-btn';
    rm.setAttribute('aria-label', `إزالة ${id}`);
    rm.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/></svg>';
    rm.addEventListener('click', () => {
      const next = clone(state);
      delete next.items[id];
      commit(next, { force: true });
      toast(`تمت إزالة ${id}`);
    });
    li.append(code, sel, rm);
    odItems.append(li);
  }

  const ownParts = settings.sizes.filter((s) => (state.own[s.id] || 0) > 0).map((s) => `${state.own[s.id]} ${s.name}`);
  odOwn.hidden = !ownParts.length;
  odOwn.textContent = ownParts.length ? `صورك الخاصة: ${ownParts.join('، ')} — سترسلها في واتساب.` : '';

  updateSendLink();
}

function updateSendLink() {
  const problem = orderProblem();
  odError.textContent = problem;
  odSend.setAttribute('aria-disabled', problem ? 'true' : 'false');
  odSend.href = problem ? '#' : buildWhatsAppUrl(settings.whatsappNumber, buildMessage(state, settings));
}

odSend.addEventListener('click', (e) => {
  const problem = orderProblem();
  if (problem) {
    e.preventDefault();
    odError.textContent = problem;
    return;
  }
  updateSendLink();
});

function onFieldInput() {
  state.name = odName.value;
  state.notes = odNotes.value;
  save();
  updateSendLink();
}
odName.addEventListener('input', onFieldInput);
odNotes.addEventListener('input', onFieldInput);
$('#od-form')!.addEventListener('submit', (e) => e.preventDefault());

function openOrder() {
  odName.value = state.name || '';
  odNotes.value = state.notes || '';
  renderOrderDialog();
  orderDialog.showModal();
}

// ===== أزرار عامة =====
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'open-order') openOrder();
  if (action === 'reset') {
    if (!countPieces(state) && !state.board) return;
    if (!window.confirm('هل تريد مسح كل اختياراتك والبدء من جديد؟')) return;
    state = emptyState() as State;
    save();
    ownToggle.checked = false;
    ownSizes.hidden = true;
    if (orderDialog.open) orderDialog.close();
    render();
    toast('بدأنا من جديد');
  }
  const closer = target.closest('[data-close]');
  if (closer) closer.closest('dialog')?.close();
});

// إغلاق الحوار عند الضغط خارج محتواه
for (const d of [sizeDialog, orderDialog]) {
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
}

// ===== الشريط السفلي في الجوال =====
const panel = $('#order-panel')!;
const hero = $('#top');
let heroVisible = true;
const mobileQuery = window.matchMedia('(max-width: 1023px)');
function updateBarVisibility() {
  const idle = heroVisible && !state.board && countPieces(state) === 0;
  panel.classList.toggle('is-idle', idle);
  const h = mobileQuery.matches && !idle ? panel.offsetHeight : 0;
  document.body.style.setProperty('--bar-h', `${h}px`);
}
if (hero && 'IntersectionObserver' in window) {
  new IntersectionObserver(
    ([entry]) => {
      heroVisible = entry.isIntersecting;
      updateBarVisibility();
    },
    { threshold: 0.15 },
  ).observe(hero);
} else {
  heroVisible = false;
}
mobileQuery.addEventListener?.('change', updateBarVisibility);
window.addEventListener('resize', updateBarVisibility, { passive: true });

// الصور التي اكتمل تحميلها قبل تشغيل السكربت
$$<HTMLImageElement>('.ph img').forEach((img) => {
  if (img.complete) img.classList.add('is-loaded');
});

render();
