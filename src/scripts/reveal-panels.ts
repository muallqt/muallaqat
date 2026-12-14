// «كيف تعمل؟» و«الأسئلة الشائعة» مخفيان حتى يضغط العميل زرهما (أو أي رابط إليهما).
// بدون JavaScript يظهران دائماً (انظر noscript في BaseLayout).
import { queryAll } from './dom';

export function setupRevealPanels() {
  const panels = queryAll('[data-reveal-panel]');
  const triggersFor = (id: string) => queryAll<HTMLAnchorElement>(`a[href="#${id}"]`);

  function setOpen(panel: HTMLElement, open: boolean) {
    panel.classList.toggle('is-open', open);
    for (const trigger of triggersFor(panel.id)) trigger.setAttribute('aria-expanded', String(open));
  }

  for (const panel of panels) {
    setOpen(panel, false);
    for (const trigger of triggersFor(panel.id)) {
      trigger.setAttribute('aria-controls', panel.id);
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        const willOpen = !panel.classList.contains('is-open') || !trigger.hasAttribute('data-reveal');
        for (const other of panels) if (other !== panel) setOpen(other, false);
        setOpen(panel, willOpen);
        if (willOpen) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  const fromHash = panels.find((panel) => `#${panel.id}` === location.hash);
  if (fromHash) setOpen(fromHash, true);
}
