// تبويبات أقسام المكتبة، مع التنقل بالأسهم حسب نمط WAI-ARIA للتبويبات
import { queryAll } from './dom';

export function setupLibraryTabs() {
  const tabs = queryAll<HTMLButtonElement>('[role="tab"]');

  function select(tab: HTMLButtonElement, moveFocus: boolean) {
    for (const other of tabs) {
      const isSelected = other === tab;
      other.setAttribute('aria-selected', String(isSelected));
      other.tabIndex = isSelected ? 0 : -1;
      const panel = document.getElementById(other.getAttribute('aria-controls')!);
      if (panel) panel.hidden = !isSelected;
    }
    if (moveFocus) tab.focus();
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab, false));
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
}
