// أدوات صغيرة للتعامل مع عناصر الصفحة

/** عنصر واحد مطلوب. إذا لم يوجد فهذا خطأ في الكود، فنرمي خطأً واضحاً بدلاً من فشل صامت. */
export function requireElement<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`[معلّقات] العنصر غير موجود: ${selector}`);
  return element;
}

export function queryAll<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

/** يضع نصاً في كل العناصر التي تحمل data-bind="name" (textContent فقط — لا HTML) */
export function setBoundText(name: string, value: string, root: ParentNode = document) {
  for (const element of queryAll(`[data-bind="${name}"]`, root)) element.textContent = value;
}

/** نسخة جديدة من قالب <template> */
export function cloneTemplate<T extends Element = HTMLElement>(templateId: string): T {
  const template = requireElement<HTMLTemplateElement>(`#${templateId}`);
  return template.content.firstElementChild!.cloneNode(true) as T;
}
