// تبويبات أقسام المكتبة، مع التنقل بالأسهم حسب نمط WAI-ARIA للتبويبات،
// والسحب يميناً أو يساراً على الصور للانتقال للقسم المجاور (على الجوال).
import { queryAll } from './dom';

/** أقل مسافة سحب أفقي (بكسل) لنعتبرها انتقالاً بين الأقسام */
const SWIPE_MIN_DISTANCE = 60;

export function setupLibraryTabs() {
  const tabs = queryAll<HTMLButtonElement>('[role="tab"]');
  const tabList = document.querySelector<HTMLElement>('[role="tablist"]');
  if (!tabs.length || !tabList) return;

  const currentIndex = () => tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

  function select(tab: HTMLButtonElement, moveFocus: boolean) {
    for (const other of tabs) {
      const isSelected = other === tab;
      other.setAttribute('aria-selected', String(isSelected));
      other.tabIndex = isSelected ? 0 : -1;
      const panel = document.getElementById(other.getAttribute('aria-controls')!);
      if (panel) panel.hidden = !isSelected;
    }
    if (moveFocus) tab.focus({ preventScroll: true });
    // نُظهر التبويب داخل شريط التبويبات فقط، بدون تحريك الصفحة
    tabList!.scrollTo({ left: tab.offsetLeft - (tabList!.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }

  /** بعد تغيير القسم من أسفل الصفحة: نرجع لأول صور القسم الجديد (تحت شريط التبويبات الثابت) */
  function scrollToPanelStart(tab: HTMLButtonElement) {
    const panel = document.getElementById(tab.getAttribute('aria-controls')!);
    if (!panel) return;
    const top = panel.getBoundingClientRect().top + window.scrollY - tabList!.offsetHeight - 8;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      select(tab, false);
      scrollToPanelStart(tab);
    });
    tab.addEventListener('keydown', (event) => {
      // الصفحة من اليمين لليسار: السهم الأيسر ينتقل للتبويب التالي
      const target = {
        ArrowLeft: (index + 1) % tabs.length,
        ArrowRight: (index - 1 + tabs.length) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      select(tabs[target], true);
    });
  });

  // السحب على الصور: الصفحة من اليمين لليسار، فالسحب يميناً يفتح القسم التالي (الذي على اليسار) والسحب يساراً يرجع للسابق
  const panelsArea = document.querySelector<HTMLElement>('[data-library-panels]');
  let startX = 0;
  let startY = 0;
  let tracking = false;
  panelsArea?.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      tracking = true;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    },
    { passive: true },
  );
  panelsArea?.addEventListener(
    'touchend',
    (event) => {
      if (!tracking) return;
      tracking = false;
      const dx = event.changedTouches[0].clientX - startX;
      const dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const index = currentIndex();
      const next = dx > 0 ? index + 1 : index - 1;
      if (next < 0 || next >= tabs.length) return;
      select(tabs[next], false);
      scrollToPanelStart(tabs[next]);
    },
    { passive: true },
  );
}
