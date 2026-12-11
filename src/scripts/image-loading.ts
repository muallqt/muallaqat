// الصور تظهر بتدرج بعد تحميلها (onload في الصفحة). هذه للصور التي اكتمل تحميلها قبل تشغيل السكربت.
import { queryAll } from './dom';

export function markLoadedImages() {
  for (const image of queryAll<HTMLImageElement>('.photo-slot img')) {
    if (image.complete) image.classList.add('is-loaded');
  }
}
