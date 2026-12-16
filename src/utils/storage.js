// دوال تنظيف وتطبيع البيانات قبل الإرسال لقاعدة البيانات

export function normalizePhone(phone = '') {
  return String(phone).replace(/[^0-9]/g, '');
}

export function normalizeReceipt(receiptNo = '') {
  return String(receiptNo).trim().replace(/\s+/g, '').toUpperCase();
}

export function normalizeDoctorCode(code = '') {
  return String(code).trim().toUpperCase();
}