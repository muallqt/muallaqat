// إنهاء مشهد الافتتاح بعد مدته أو عند الضغط على «تخطي».
// الحركة نفسها في CSS (Hero.astro)، وسرعتها يحددها سكربت صغير في BaseLayout.
const FULL_INTRO_MS = 2300;
const FAST_INTRO_MS = 1000;

export function setupIntro() {
  const root = document.documentElement;
  const finish = () => root.classList.add('intro-done');
  const isPlaying = root.classList.contains('intro-full') || root.classList.contains('intro-fast');
  if (!isPlaying) {
    finish();
    return;
  }
  const timer = window.setTimeout(finish, root.classList.contains('intro-full') ? FULL_INTRO_MS : FAST_INTRO_MS);
  document.querySelector('[data-intro-skip]')?.addEventListener('click', () => {
    window.clearTimeout(timer);
    finish();
  });
}
