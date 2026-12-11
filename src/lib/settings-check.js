// فحص ملف الإعدادات وقت البناء. أي خطأ يوقف البناء برسالة عربية واضحة
// بدلاً من أن يظهر الموقع معطلاً للعملاء.

const isPositiveNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

export function findSettingsProblems(settings) {
  const problems = [];
  const sizeIds = (settings.sizes ?? []).map((size) => size.id);

  if (!/^\d{9,15}$/.test(String(settings.whatsappNumber ?? ''))) {
    problems.push('رقم الواتساب "whatsappNumber" يجب أن يكون أرقاماً فقط بالصيغة الدولية، مثل 967789159057');
  }
  try {
    new URL(settings.siteUrl);
  } catch {
    problems.push('رابط الموقع "siteUrl" غير صحيح، مثال: https://muallaqat.shahdaziz44.workers.dev');
  }
  if (!isPositiveNumber(settings.maxFillPercent)) problems.push('"maxFillPercent" يجب أن يكون رقماً أكبر من صفر');
  if (typeof settings.groupOrder?.discountPercent !== 'number' || settings.groupOrder.discountPercent < 0 || settings.groupOrder.discountPercent >= 100) {
    problems.push('"discountPercent" في "groupOrder" يجب أن يكون رقماً من 0 إلى 99');
  }
  if (!isPositiveNumber(settings.groupOrder?.minBoards)) problems.push('"minBoards" في "groupOrder" يجب أن يكون رقماً أكبر من صفر');

  for (const board of settings.boards ?? []) {
    if (!isPositiveNumber(board.price)) problems.push(`سعر اللوحة "${board.name}" يجب أن يكون رقماً بدون علامات تنصيص، مثل 8000`);
    const fill = settings.fillPercentByPaper?.[board.paper];
    if (!fill) problems.push(`لا توجد نسب امتلاء للمقاس "${board.paper}" (اللوحة "${board.name}") في "fillPercentByPaper"`);
    for (const sizeId of sizeIds) {
      if (fill && !isPositiveNumber(fill[sizeId])) problems.push(`نسبة الحجم "${sizeId}" للمقاس "${board.paper}" يجب أن تكون رقماً أكبر من صفر`);
    }
  }

  const codes = new Set();
  const folders = new Set();
  for (const category of settings.categories ?? []) {
    if (!/^[A-Z]{2,4}$/.test(category.code)) problems.push(`رمز القسم "${category.code}" يجب أن يكون من 2 إلى 4 حروف إنجليزية كبيرة`);
    if (!/^[a-z0-9-]+$/.test(category.folder)) problems.push(`اسم المجلد "${category.folder}" يجب أن يكون بحروف إنجليزية صغيرة بدون مسافات`);
    if (codes.has(category.code)) problems.push(`رمز القسم "${category.code}" مكرر`);
    if (folders.has(category.folder)) problems.push(`المجلد "${category.folder}" مكرر`);
    codes.add(category.code);
    folders.add(category.folder);
  }
  return problems;
}

export function assertValidSettings(settings) {
  const problems = findSettingsProblems(settings);
  if (problems.length) {
    throw new Error(`[معلّقات] يوجد خطأ في src/config/settings.json:\n- ${problems.join('\n- ')}`);
  }
}
