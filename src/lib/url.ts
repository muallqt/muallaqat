// روابط الملفات مع مسار الموقع الأساسي (يكون / عادةً، أو مجلداً مثل /muallaqat/ إن كان في الرابط مسار)

export function withBase(filePath: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${filePath.replace(/^\//, '')}`;
}
