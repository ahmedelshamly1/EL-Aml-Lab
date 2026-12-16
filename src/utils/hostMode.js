// تحديد وضع الاستضافة والبيئة الحالية
export function getHostMode() {
  if (typeof window === 'undefined') return 'server';

  const hostname = window.location.hostname;
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.');

  return isLocal ? 'development' : 'production';
}

export function isProductionHost() {
  return getHostMode() === 'production';
}

// تحديد ما إذا كان المضيف الحالي مخصصاً للإدارة
export function isAdminHost() {
  if (typeof window === 'undefined') return false;

  const hostname = window.location.hostname.toLowerCase();
  const params = new URLSearchParams(window.location.search);

  return (
    hostname.startsWith('admin.') ||
    params.get('mode') === 'admin' ||
    window.location.pathname.startsWith('/admin')
  );
}

// دالة مساعدة لتوليد رابط صفحة/وضع شقيق بشكل آمن بنظام الـ Hash
export function getSiblingSiteUrl(queryOrPath = '') {
  if (typeof window === 'undefined') return '#/results';

  const url = new URL(window.location.href);

  // لو المطلوب الانتقال لموقع العيانين، نشيل وضع الإدارة من الـ query ونوجه لـ #/results
  if (queryOrPath === 'patient' || queryOrPath === '/patient' || queryOrPath === 'results') {
    url.searchParams.delete('mode');
    url.hash = '#/results';
    return url.toString();
  }

  // لو المطلوب الانتقال لوضع الإدارة
  if (queryOrPath === 'admin' || queryOrPath === '/admin') {
    url.searchParams.set('mode', 'admin');
    url.hash = '#/admin';
    return url.toString();
  }

  if (!queryOrPath) {
    return `${url.pathname}${url.search}${url.hash || '#/'}`;
  }

  if (queryOrPath.startsWith('?')) {
    return `${url.pathname}${queryOrPath}${url.hash || ''}`;
  }

  if (queryOrPath.startsWith('#')) {
    url.hash = queryOrPath;
    return url.toString();
  }

  const normalizedHash = queryOrPath.startsWith('/') ? `#${queryOrPath}` : `#/${queryOrPath}`;
  url.hash = normalizedHash;
  return url.toString();
}