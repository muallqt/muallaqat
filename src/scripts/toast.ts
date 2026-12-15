// رسالة قصيرة أسفل الشاشة
import { requireElement } from './dom';

let hideTimer = 0;

export function showToast(message: string, { warning = false, duration = 0 } = {}) {
  const toast = requireElement('[data-toast]');
  toast.textContent = message;
  toast.classList.toggle('is-warning', warning);
  toast.classList.add('is-visible');
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration || (warning ? 3800 : 2200));
}
