// ملخص اللوحة الحالية ومؤشر الامتلاء (لوحة جانبية على الكمبيوتر / شريط سفلي على الجوال)
import settings from '../config/settings.json';
import { countPieces } from '../lib/design.js';
import { findBoard, fillPercent, fillStatus } from '../lib/fill.js';
import { formatPercent, formatPrice } from '../lib/format.js';
import { activeMember, memberBoardTitle } from '../lib/order.js';
import { orderTotals } from '../lib/pricing.js';
import type { Invite, Order } from '../lib/types';
import { queryAll, requireElement, setBoundText } from './dom';
import type { OrderStore } from './store';

/** عنوان اللوحة الحالية حسب نوع الطلب */
export function activeBoardTitle(order: Order, invite: Invite | null) {
  if (invite) return `لوحة ${invite.memberName}`;
  if (order.mode === 'group') return memberBoardTitle(activeMember(order), order.customerName);
  return 'لوحتك';
}

/** يملأ كل عناصر data-bind المشتركة بين الملخص ونافذة الطلب */
function renderSummary(order: Order, invite: Invite | null) {
  const { design } = activeMember(order);
  const board = findBoard(design.boardId, settings);
  const percent = fillPercent(design, settings);
  const status = fillStatus(percent, settings);
  const price = board ? formatPrice(board.price, settings.currency) : '—';
  const totals = orderTotals(order, settings);

  setBoundText('panel-title', activeBoardTitle(order, invite));
  setBoundText('board', board ? board.name : 'لم تختر بعد');
  setBoundText('board-short', board ? board.name : 'اختر لوحة');
  setBoundText('piece-count', String(countPieces(design)));
  setBoundText('percent', percent === null ? '—' : formatPercent(percent));
  setBoundText('status', status.message);
  setBoundText('price', price);
  setBoundText('ready-count', String(totals.boardCount));
  setBoundText('group-total', formatPrice(totals.total, settings.currency));
  setBoundText('confirm-label', invite ? 'رجّع تصميمي' : order.mode === 'group' ? 'تأكيد الطلب الجماعي' : 'تأكيد الطلب');

  for (const element of queryAll('[data-group-only]')) element.hidden = order.mode !== 'group' || Boolean(invite);

  const max = settings.maxFillPercent;
  const filled = percent ?? 0;
  for (const meter of queryAll('[data-meter]')) {
    meter.dataset.level = status.level;
    meter.style.setProperty('--fill', `${Math.min(filled, 100)}%`);
    meter.style.setProperty('--bar', `${Math.min((filled / max) * 100, 100)}%`);
    meter.style.setProperty('--mark', `${(100 / max) * 100}%`);
  }
  for (const bar of queryAll('[data-meter-bar]')) {
    bar.setAttribute('aria-valuemax', String(max));
    bar.setAttribute('aria-valuenow', String(Math.round(filled)));
    bar.setAttribute('aria-valuetext', `${percent === null ? '' : formatPercent(percent)} ${status.message}`);
  }
}

export function setupOrderPanel(store: OrderStore, invite: Invite | null) {
  const panel = requireElement('[data-order-panel]');
  const hero = document.getElementById('top');
  const mobileLayout = window.matchMedia('(max-width: 1023px)');
  let heroVisible = Boolean(hero);

  // على الجوال: الشريط السفلي لا يزاحم الواجهة الرئيسية قبل أن يبدأ العميل
  function updateVisibility() {
    const order = store.get();
    const { design } = activeMember(order);
    const hasStarted = Boolean(invite) || order.mode === 'group' || design.boardId !== null || countPieces(design) > 0;
    const hidden = heroVisible && !hasStarted;
    panel.classList.toggle('is-hidden', hidden);
    const height = mobileLayout.matches && !hidden ? panel.offsetHeight : 0;
    document.body.style.setProperty('--bottom-bar-height', `${height}px`);
  }

  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        heroVisible = entry.isIntersecting;
        updateVisibility();
      },
      { threshold: 0.15 },
    ).observe(hero);
  }
  mobileLayout.addEventListener('change', updateVisibility);
  window.addEventListener('resize', updateVisibility, { passive: true });

  store.subscribe((order) => {
    renderSummary(order, invite);
    updateVisibility();
  });
}
