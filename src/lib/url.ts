// روابط الملفات مع مسار الموقع الأساسي (على GitHub Pages يكون الموقع داخل مجلد مثل /muallaqat/)

export function withBase(filePath: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${filePath.replace(/^\//, '')}`;
}
