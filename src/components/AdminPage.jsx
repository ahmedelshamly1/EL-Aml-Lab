import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Upload,
  Plus,
  Building2,
  Stethoscope,
  Trash2,
  Save,
  Syringe,
  LogOut,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { todayISO } from '../utils/date';
import {
  normalizeDoctorCode,
  normalizePhone,
  normalizeReceipt,
} from '../utils/storage';
import { savePdfBlob } from '../utils/pdfStore';
import { uploadResultPdfToStorage } from '../services/labService';
import StaffManagementSection from './StaffManagementSection';

function formatUploadTime(isoString) {
  if (!isoString) return '';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminPage({
  cases,
  prices,
  bookings,
  doctors,
  branches = [],
  timeSlots = [],
  onUpdateCases,
  onUpdatePrices,
  onUpdateDoctors,
  onUpdateBookings,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState({ text: '', type: 'success' });

  // نموذج إضافة حالة جديدة
  const [sourceBookingId, setSourceBookingId] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [tests, setTests] = useState('');
  const [doctorCode, setDoctorCode] = useState('');

  // نموذج إضافة طبيب جديد
  const [docName, setDocName] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('');
  const [docCode, setDocCode] = useState('');
  const [docPhone, setDocPhone] = useState('');

  // نموذج إضافة تحليل جديد للأسعار
  const [newTestName, setNewTestName] = useState('');
  const [newTestCode, setNewTestCode] = useState('');
  const [newTestPrice, setNewTestPrice] = useState('');
  const [newTestRequiresFasting, setNewTestRequiresFasting] = useState(false);
  const [newTestTurnaround, setNewTestTurnaround] = useState('نفس اليوم مساءً');

  const isOwner = profile?.role === 'owner';
  const staffBranchId = !isOwner ? profile?.branch_id || '' : '';
  const unlocked = Boolean(session?.user && profile && profile.is_active !== false);

  function canAccessBranch(targetBranchId) {
    if (isOwner) return true;
    if (!staffBranchId || !targetBranchId) return false;
    return targetBranchId === staffBranchId;
  }

  function notify(text, type = 'success') {
    setToast({ text, type });
    setTimeout(() => setToast({ text: '', type: 'success' }), 4500);
  }

  async function resolveStaffProfile(currentSession) {
    if (!currentSession?.user || !isSupabaseConfigured || !supabase) {
      setProfile(null);
      setAuthLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, branch_id, is_active')
      .eq('id', currentSession.user.id)
      .single();

    if (error || !data || data.is_active === false) {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      setAuthError('هذا الحساب غير نشط أو غير مسموح له بالدخول.');
      setAuthLoading(false);
      return;
    }

    setProfile(data);
    setAuthError('');
    if (data.role === 'branch_staff' && data.branch_id) {
      setBranchId(data.branch_id);
    }
    setAuthLoading(false);
  }

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError('إعدادات Supabase غير مكتملة.');
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      const current = data?.session ?? null;
      setSession(current);
      resolveStaffProfile(current);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      resolveStaffProfile(nextSession ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) {
      setAuthError('إعدادات Supabase غير مكتملة.');
      return;
    }

    setSubmittingAuth(true);
    setAuthError('');

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setAuthError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      setSubmittingAuth(false);
      return;
    }

    setSubmittingAuth(false);
  }

  async function handleLogout() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setPassword('');
  }

  function suggestNextDoctorCode() {
    const nums = doctors
      .map((d) => parseInt(String(d.code).replace(/\D/g, ''), 10))
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length ? Math.max(...nums) : 300;
    return `DR-${maxNum + 1}`;
  }

  function handleAddDoctor(e) {
    e.preventDefault();
    if (!isOwner) {
      notify('إدارة الأطباء متاحة للمدير فقط.', 'error');
      return;
    }
    if (!docName.trim()) return;
    const finalCode = normalizeDoctorCode(docCode || suggestNextDoctorCode());
    if (doctors.some((d) => normalizeDoctorCode(d.code) === finalCode)) {
      notify(`الكود ${finalCode} موجود بالفعل — اختار كود تاني.`, 'error');
      return;
    }
    const newDoc = {
      code: finalCode,
      name: docName.trim(),
      specialty: docSpecialty.trim() || 'طب عام',
      phone: normalizePhone(docPhone),
    };
    onUpdateDoctors([newDoc, ...doctors]);
    setDocName('');
    setDocSpecialty('');
    setDocCode('');
    setDocPhone('');
    notify(`تم تسجيل ${newDoc.name} بكود ${newDoc.code} — يقدر يدخل فوراً.`);
  }

  function handleDeleteDoctor(code) {
    if (!isOwner) {
      notify('حذف الأطباء متاح للمدير فقط.', 'error');
      return;
    }
    const target = doctors.find((d) => d.code === code);
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف الطبيب ${target?.name || code} (${code})؟`
    );
    if (!confirmed) return;

    const next = doctors.filter((d) => d.code !== code);
    onUpdateDoctors(next, code);
    if (doctorCode === code) setDoctorCode('');
    notify(`تم حذف كود الطبيب ${code}.`);
  }

 async function handleAddCase(e) {
  e.preventDefault();
  const cleanReceipt = normalizeReceipt(receiptNo);
  const cleanPhone = normalizePhone(phone);
  const cleanName = patientName.trim();

  if (!cleanReceipt || !cleanPhone) {
    notify('تأكد من إدخال رقم الإيصال ورقم الموبايل بشكل صحيح.', 'error');
    return;
  }

  const activeBranchId = staffBranchId || branchId || branches[0]?.id || '';
  if (!canAccessBranch(activeBranchId)) {
    notify('غير مسموح بإضافة حالة لفرع آخر.', 'error');
    return;
  }

  const exists = cases.some(
    (c) => normalizeReceipt(c.receiptNo) === cleanReceipt
  );
  if (exists) {
    notify(
      `رقم الإيصال #${cleanReceipt} مسجّل بالفعل — استخدم رقماً جديداً.`,
      'error'
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const newItem = {
    receiptNo: cleanReceipt,
    phone: cleanPhone,
    patientName: cleanName,
    branchId: activeBranchId,
    tests: tests.trim() || 'تحاليل طبية',
    status: 'processing',
    expectedTime: 'اليوم مساءً',
    doctorCode,
    date: todayISO(),
    pdfName: '',
    pdfPath: '',
    hasCustomPdf: false,
    summaryRows: [],
    uploadedByName: '',
    uploadedByEmail: '',
    uploadedAt: '',
  };

  try {
    const result = await onUpdateCases([newItem, ...cases], newItem);
    if (result === false || result?.error) {
      notify(
        result?.error?.message ||
          `تعذر حفظ الإيصال #${cleanReceipt} في قاعدة البيانات.`,
        'error'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
  } catch (err) {
    notify(
      err?.message || `تعذر حفظ الإيصال #${cleanReceipt} في قاعدة البيانات.`,
      'error'
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  if (onUpdateBookings && Array.isArray(bookings)) {
    const removedIds = [];
    const remainingBookings = bookings.filter((b) => {
      if (!canAccessBranch(b.branchId)) return true;
      if (sourceBookingId && b.id === sourceBookingId) {
        removedIds.push(b.id);
        return false;
      }
      const samePhone =
        cleanPhone &&
        normalizePhone(b.phone) &&
        normalizePhone(b.phone) === cleanPhone;
      const sameName =
        cleanName &&
        String(b.patientName || '').trim().toLowerCase() ===
          cleanName.toLowerCase();
      if (samePhone || sameName) {
        removedIds.push(b.id);
        return false;
      }
      return true;
    });
    onUpdateBookings(remainingBookings, removedIds);
  }

  setSourceBookingId('');
  setReceiptNo('');
  setPatientName('');
  setPhone('');
  setTests('');
  setDoctorCode('');
  notify(`تم حفظ الإيصال #${cleanReceipt} وحذفه من الحجوزات!`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

  function handleDeleteCase(targetReceipt) {
    if (!isOwner) {
      notify('حذف الحالات متاح للمدير فقط.', 'error');
      return;
    }
    const targetCase = cases.find((c) => c.receiptNo === targetReceipt);
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف/أرشفة الإيصال #${targetReceipt}${
        targetCase?.patientName ? ` باسم ${targetCase.patientName}` : ''
      }؟`
    );
    if (!confirmed) return;

    const next = cases.filter((c) => c.receiptNo !== targetReceipt);
    onUpdateCases(next, targetReceipt);
    notify(`تم حذف الإيصال #${targetReceipt}.`);
  }

  function handleSampleFromBooking(booking) {
    if (!canAccessBranch(booking.branchId)) {
      notify('هذا الحجز تابع لفرع آخر.', 'error');
      return;
    }
    setSourceBookingId(booking.id || '');
    setPatientName(booking.patientName || '');
    setPhone(booking.phone || '');
    setBranchId(staffBranchId || booking.branchId || branches[0]?.id || '');
    setTests(booking.testNote || '');
    notify(
      `تم نقل بيانات حجز ${booking.patientName} لفورم تسجيل الحالة — اكتب رقم الإيصال واحفظ.`
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDeleteBooking(bookingId) {
    if (!isOwner) {
      notify('حذف الحجوزات متاح للمدير فقط.', 'error');
      return;
    }
    if (!onUpdateBookings) return;
    const confirmed = window.confirm('هل أنت متأكد من حذف هذا الحجز؟');
    if (!confirmed) return;

    const next = bookings.filter((b) => b.id !== bookingId);
    onUpdateBookings(next, [bookingId]);
    notify(`تم حذف الحجز ${bookingId}.`);
  }

  async function handleUploadPdf(targetReceipt, file) {
    if (!file) return;
    const targetCase = cases.find((c) => c.receiptNo === targetReceipt);
    if (!targetCase || !canAccessBranch(targetCase.branchId)) {
      notify('غير مسموح برفع أو استبدال ملف لحالة تابعة لفرع آخر.', 'error');
      return;
    }

    await savePdfBlob(targetReceipt, file);
    const uploadedInfo = await uploadResultPdfToStorage(
      targetReceipt,
      file,
      targetCase.branchId || 'general'
    );

    const uploaderName =
      profile?.full_name || session?.user?.email || 'موظف المعمل';
    const uploaderEmail = profile?.email || session?.user?.email || '';
    const uploadedAt = new Date().toISOString();

    const next = cases.map((c) =>
      c.receiptNo === targetReceipt
        ? {
            ...c,
            status: 'ready',
            expectedTime: 'جاهزة الآن',
            pdfName: uploadedInfo?.pdfName || file.name,
            pdfPath: uploadedInfo?.pdfPath || c.pdfPath || '',
            hasCustomPdf: true,
            uploadedByName: uploaderName,
            uploadedByEmail: uploaderEmail,
            uploadedAt,
          }
        : c
    );
    onUpdateCases(next);
    notify(
      `تم رفع ${file.name} لإيصال #${targetReceipt} — النتيجة ظاهرة للمريض الآن.`
    );
  }

  function handlePriceChange(id, value) {
    if (!isOwner) return;
    const num = Math.max(0, Number(value) || 0);
    const next = prices.map((p) => (p.id === id ? { ...p, price: num } : p));
    onUpdatePrices(next);
  }

  function handleDeletePrice(id) {
    if (!isOwner) {
      notify('حذف الأسعار متاح للمدير فقط.', 'error');
      return;
    }
    const target = prices.find((p) => p.id === id);
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف "${target?.name || 'التحليل'}" من قائمة الأسعار؟`
    );
    if (!confirmed) return;

    const next = prices.filter((p) => p.id !== id);
    onUpdatePrices(next, id);
    notify(`تم حذف "${target?.name || 'التحليل'}" من قائمة الأسعار.`);
  }

  function handleAddPrice(e) {
    e.preventDefault();
    if (!isOwner) {
      notify('إضافة الأسعار متاحة للمدير فقط.', 'error');
      return;
    }
    if (!newTestName.trim() || !newTestPrice) return;
    const item = {
      id: `custom-${Date.now()}`,
      name: newTestName.trim(),
      code: newTestCode.trim() || 'Lab',
      price: Math.max(0, Number(newTestPrice) || 0),
      fasting: newTestRequiresFasting
        ? 'صيام 8–10 ساعات (ماء فقط)'
        : 'لا يشترط صيام',
      turnaround: newTestTurnaround.trim() || 'نفس اليوم مساءً',
    };
    onUpdatePrices([item, ...prices]);
    setNewTestName('');
    setNewTestCode('');
    setNewTestPrice('');
    setNewTestRequiresFasting(false);
    setNewTestTurnaround('نفس اليوم مساءً');
    notify(`تمت إضافة "${item.name}" لقائمة الأسعار.`);
  }

  function handleSavePricesChanges() {
    if (!isOwner) {
      notify('حفظ تعديلات الأسعار متاح للمدير فقط.', 'error');
      return;
    }
    onUpdatePrices([...prices]);
    notify('تم حفظ التعديلات بنجاح!');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (authLoading) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-base font-extrabold text-slate-700">
          جاري التحقق من صلاحيات الدخول...
        </p>
      </section>
    );
  }

  if (!unlocked) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-lab-blue" />
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              لوحة الإدارة والموظفة
            </h1>
            <p className="text-xs font-bold text-slate-500">
              تسجيل الدخول بالبريد الإلكتروني وكلمة المرور
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="البريد الإلكتروني"
            className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-bold"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="كلمة المرور"
            className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-bold"
          />
          {authError && (
            <p className="text-sm font-bold text-rose-700">{authError}</p>
          )}
          <button
            type="submit"
            disabled={submittingAuth}
            className="min-h-[52px] w-full rounded-xl bg-lab-blue text-lg font-extrabold text-white hover:bg-lab-blue-dark disabled:opacity-60"
          >
            {submittingAuth ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>
      </section>
    );
  }

  const today = todayISO();
  const visibleBranches = isOwner
    ? branches
    : branches.filter((b) => b.id === staffBranchId);
  const visibleCases = isOwner
    ? cases
    : cases.filter((c) => c.branchId === staffBranchId);
  const visibleBookings = isOwner
    ? bookings
    : bookings.filter((b) => b.branchId === staffBranchId);
  const todayCases = visibleCases.filter((c) => c.date === today);
  const currentBranchObj = branches.find((b) => b.id === staffBranchId);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="text-sm font-extrabold text-slate-800">
          <span>{profile.full_name}</span>
          <span className="mx-2 text-slate-400">•</span>
          <span className="text-lab-blue">
            {isOwner
              ? 'مدير المعمل (صلاحية كاملة)'
              : `موظف فرع (${currentBranchObj?.name || staffBranchId || 'غير محدد'})`}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </div>

      {toast.text && (
        <div
          role="status"
          className={`fixed top-20 left-1/2 z-50 flex w-[92%] max-w-lg -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border-2 px-5 py-4 text-base font-extrabold text-white shadow-xl ${
            toast.type === 'error'
              ? 'border-rose-300 bg-rose-600'
              : 'border-emerald-400 bg-lab-green'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast({ text: '', type: 'success' })}
            className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold hover:bg-white/30"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* متابعة الفرع / الفرعين */}
      <div
        className={`grid gap-4 ${
          visibleBranches.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {visibleBranches.map((branch) => {
          const list = todayCases.filter((c) => c.branchId === branch.id);
          const readyCount = list.filter((c) => c.status === 'ready').length;
          const procCount = list.length - readyCount;
          const bookCount = visibleBookings.filter(
            (b) => b.branchId === branch.id && b.date === today
          ).length;

          return (
            <div
              key={branch.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <Building2 className="h-6 w-6 text-lab-blue" />
                <span>{branch.name} — النهارده</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-blue-50 p-3">
                  <div className="text-2xl font-extrabold text-lab-blue">
                    {list.length}
                  </div>
                  <div className="text-xs font-bold text-slate-700">
                    إجمالي الحالات
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <div className="text-2xl font-extrabold text-lab-green">
                    {readyCount}
                  </div>
                  <div className="text-xs font-bold text-slate-700">جاهزة</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <div className="text-2xl font-extrabold text-amber-700">
                    {procCount}
                  </div>
                  <div className="text-xs font-bold text-slate-700">
                    جاري التحليل
                  </div>
                </div>
              </div>
              <div className="mt-3 text-sm font-bold text-slate-600">
                حجوزات اليوم للفرع: {bookCount}
              </div>
            </div>
          );
        })}
      </div>

      {/* تسجيل إيصال جديد */}
      <form
        onSubmit={handleAddCase}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-xl font-extrabold text-slate-900">
          1) تسجيل حالة جديدة (وقت سحب العينة)
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={receiptNo}
            onChange={(e) => setReceiptNo(e.target.value)}
            placeholder="رقم الإيصال (مثال: 1046)"
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold"
          />
          <input
            type="text"
            required
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="اسم المريض"
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="رقم الموبايل"
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold"
          />
          <select
            value={staffBranchId || branchId}
            disabled={Boolean(staffBranchId)}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold disabled:bg-slate-100"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={tests}
            onChange={(e) => setTests(e.target.value)}
            placeholder="التحاليل المطلوبة"
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold"
          />
          <select
            value={doctorCode}
            onChange={(e) => setDoctorCode(e.target.value)}
            className="rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-base font-bold"
          >
            <option value="">بدون طبيب محوّل</option>
            {doctors.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-lab-blue px-5 py-2.5 text-base font-extrabold text-white hover:bg-lab-blue-dark"
        >
          <Plus className="h-5 w-5" />
          <span>حفظ الإيصال</span>
        </button>
      </form>

      {/* رفع PDF بضغطة واحدة — لفرع الموظف فقط */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-900">
          2) رفع ملف PDF للنتيجة ({isOwner ? 'كل الفروع' : currentBranchObj?.name || 'فرعك'})
        </h2>
        <div className="space-y-3">
          {visibleCases.map((item) => {
            const allowUpload = canAccessBranch(item.branchId);
            return (
              <div
                key={item.receiptNo}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    #{item.receiptNo} — {item.patientName} ({item.phone})
                  </div>
                  <div className="text-sm font-semibold text-slate-600">
                    {branches.find((b) => b.id === item.branchId)?.name} •{' '}
                    {item.status === 'ready' ? 'جاهزة' : 'جاري التحليل'}
                    {item.pdfName ? ` • ${item.pdfName}` : ''}
                  </div>
                  {item.uploadedByName && (
                    <div className="mt-1 text-xs font-bold text-slate-500">
                      تم الرفع بواسطة: {item.uploadedByName}
                      {item.uploadedAt
                        ? `، الساعة ${formatUploadTime(item.uploadedAt)}`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {allowUpload && (
                    <label className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-lab-green px-4 py-2 text-sm font-extrabold text-white hover:bg-lab-green-dark">
                      <Upload className="h-4 w-4" />
                      <span>
                        {item.status === 'ready' ? 'استبدال PDF' : 'رفع PDF'}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadPdf(item.receiptNo, e.target.files?.[0])
                        }
                      />
                    </label>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCase(item.receiptNo)}
                      aria-label={`حذف إيصال ${item.receiptNo}`}
                      title="حذف الحالة"
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-rose-50 px-3 py-2 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {visibleCases.length === 0 && (
            <p className="text-sm font-bold text-slate-500">
              لا توجد حالات مسجلة لهذا الفرع حالياً.
            </p>
          )}
        </div>
      </div>

      {/* تسجيل وإدارة الأطباء — للمدير فقط */}
      {isOwner && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-6 w-6 text-lab-blue" />
            <h2 className="text-xl font-extrabold text-slate-900">
              3) تسجيل الأطباء المحوّلين ({doctors.length})
            </h2>
          </div>

          <form onSubmit={handleAddDoctor} className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="اسم الطبيب (د. أحمد...)"
              className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
            />
            <input
              type="text"
              value={docSpecialty}
              onChange={(e) => setDocSpecialty(e.target.value)}
              placeholder="التخصص (باطنة / أطفال...)"
              className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
            />
            <input
              type="text"
              dir="ltr"
              value={docCode}
              onChange={(e) => setDocCode(e.target.value)}
              placeholder={`الكود (تلقائي: ${suggestNextDoctorCode()})`}
              className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold uppercase"
            />
            <input
              type="tel"
              value={docPhone}
              onChange={(e) => setDocPhone(e.target.value)}
              placeholder="موبايل الطبيب (اختياري)"
              className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
            />
            <button
              type="submit"
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-lab-blue px-4 py-2.5 text-sm font-extrabold text-white hover:bg-lab-blue-dark sm:col-span-4 sm:w-fit"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل الطبيب</span>
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {doctors.map((doc) => (
              <div
                key={doc.code}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    {doc.name}
                  </div>
                  <div className="text-xs font-bold text-slate-600">
                    {doc.specialty}
                    {doc.phone ? ` • ${doc.phone}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    dir="ltr"
                    className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-extrabold text-lab-blue"
                  >
                    {doc.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoctor(doc.code)}
                    aria-label={`حذف ${doc.name}`}
                    className="rounded-lg bg-rose-50 p-2 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* تعديل الأسعار مباشرة — للمدير فقط */}
      {isOwner && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-extrabold text-slate-900">
            4) تعديل الأسعار بنفسك (يتحدّث فوراً)
          </h2>

          <form onSubmit={handleAddPrice} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={newTestName}
                onChange={(e) => setNewTestName(e.target.value)}
                placeholder="اسم التحليل الجديد"
                className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
              />
              <input
                type="text"
                value={newTestCode}
                onChange={(e) => setNewTestCode(e.target.value)}
                placeholder="الاختصار (مثال: CRP)"
                className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
              />
              <input
                type="number"
                required
                value={newTestPrice}
                onChange={(e) => setNewTestPrice(e.target.value)}
                placeholder="السعر بالجنيه"
                className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={newTestTurnaround}
                onChange={(e) => setNewTestTurnaround(e.target.value)}
                placeholder="ميعاد ظهور النتيجة (مثال: نفس اليوم مساءً)"
                aria-label="ميعاد ظهور النتيجة"
                className="flex-1 rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
              />

              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-2 text-sm font-extrabold text-slate-800">
                <input
                  type="checkbox"
                  checked={newTestRequiresFasting}
                  onChange={(e) => setNewTestRequiresFasting(e.target.checked)}
                  className="h-4 w-4 accent-lab-green"
                />
                <span>يشترط صيام</span>
              </label>

              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-lab-blue px-5 py-2.5 text-sm font-extrabold text-white hover:bg-lab-blue-dark"
              >
                إضافة تحليل
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100">
            {prices.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    {item.name}
                  </div>
                  <div className="text-xs font-bold text-slate-500">
                    {item.code} • {item.fasting} • النتيجة: {item.turnaround}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={item.price}
                    onChange={(e) => handlePriceChange(item.id, e.target.value)}
                    aria-label={`سعر ${item.name}`}
                    className="w-28 rounded-xl border-2 border-slate-300 px-3 py-2 text-base font-extrabold"
                  />
                  <span className="text-sm font-extrabold text-slate-700">
                    ج.م
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeletePrice(item.id)}
                    aria-label={`حذف ${item.name}`}
                    title="حذف التحليل"
                    className="rounded-xl bg-rose-50 p-2.5 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleSavePricesChanges}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-lab-green px-6 py-3 text-base font-extrabold text-white shadow-sm hover:bg-lab-green-dark sm:w-auto"
            >
              <Save className="h-5 w-5" />
              <span>حفظ التعديلات</span>
            </button>
          </div>
        </div>
      )}

      {/* أحدث الحجوزات */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-900">
          5) حجوزات سحب العينات ({visibleBookings.length})
        </h2>
        {visibleBookings.map((b) => (
          <div
            key={b.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm font-bold text-slate-800 sm:flex-row sm:items-center"
          >
            <div>
              {b.patientName} ({b.phone}) —{' '}
              {branches.find((br) => br.id === b.branchId)?.name} — {b.date} —{' '}
              {timeSlots.find((s) => s.id === b.slotId)?.label} —{' '}
              {b.fasting ? 'صايم' : 'غير صايم'} ({b.testNote})
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {canAccessBranch(b.branchId) && (
                <button
                  type="button"
                  onClick={() => handleSampleFromBooking(b)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-extrabold text-lab-blue hover:bg-blue-100"
                >
                  <Syringe className="h-4 w-4" />
                  <span>سحب العينة</span>
                </button>
              )}

              {isOwner && (
                <button
                  type="button"
                  onClick={() => handleDeleteBooking(b.id)}
                  aria-label={`حذف حجز ${b.patientName}`}
                  title="حذف الحجز"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-rose-50 px-3 py-2 text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {isOwner && (
        <StaffManagementSection branches={branches} notify={notify} />
      )}
    </section>
  );
}