import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Download,
  AlertCircle,
  Building2,
  Hash,
  FlaskConical,
  ShieldCheck,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { normalizePhone, normalizeReceipt } from '../utils/storage';

const BRANCH_NAMES = {
  galaa: 'فرع الجلاء — طنطا',
  stad: 'فرع الاستاد — طنطا',
};

const STATUS_CONFIG = {
  ready: {
    label: 'النتيجة جاهزة',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
    accentBorder: 'border-emerald-200/80',
    isReady: true,
  },
  processing: {
    label: 'جاري العمل على التحليل',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/90',
    accentBorder: 'border-amber-200/80',
    isReady: false,
  },
};

function sanitizeFilePart(value, fallback = '') {
  const cleaned = String(value || '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function getIsoDatePart(caseData) {
  const rawDate = caseData?.date || caseData?.created_at;
  if (!rawDate) return '';

  const parsed = new Date(rawDate);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return sanitizeFilePart(String(rawDate).slice(0, 20));
}

function buildResultFileName(caseData) {
  const patientPart = sanitizeFilePart(caseData?.patient_name, 'نتيجة تحليل');
  const testsPart = Array.isArray(caseData?.tests)
    ? sanitizeFilePart(caseData.tests.join(' - '))
    : sanitizeFilePart(caseData?.tests);
  const datePart = getIsoDatePart(caseData);

  const parts = [patientPart, testsPart, datePart].filter(Boolean);
  const baseName = parts.join(' - ');
  return `${baseName.slice(0, 150)}.pdf`;
}

function formatResultDate(caseData) {
  const rawDate = caseData?.date || caseData?.created_at;
  if (!rawDate) return 'غير محدد';

  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return String(rawDate);
  }

  return parsed.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function ResultsPage() {
  const [receiptNo, setReceiptNo] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [caseData, setCaseData] = useState(null);
  const [openingPdf, setOpeningPdf] = useState(false);

  const resultCardRef = useRef(null);

  useEffect(() => {
    if (caseData && resultCardRef.current) {
      requestAnimationFrame(() => {
        resultCardRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  }, [caseData]);

  async function handleSearch(e) {
    e.preventDefault();
    setErrorMsg('');
    setCaseData(null);

    const cleanReceipt = normalizeReceipt(receiptNo);
    const cleanPhone = normalizePhone(phone);

    if (!cleanReceipt || !cleanPhone) {
      setErrorMsg('البيانات غير صحيحة');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('lookup_patient_case', {
        p_receipt_no: cleanReceipt,
        p_phone: cleanPhone,
      });

      if (error || !data?.ok || !data?.case) {
        setErrorMsg('البيانات غير صحيحة');
        return;
      }

      setCaseData(data.case);
    } catch {
      setErrorMsg('البيانات غير صحيحة');
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenPdf() {
    if (!caseData?.pdf_path) return;
    setOpeningPdf(true);
    setErrorMsg('');

    const fileName = buildResultFileName(caseData);

    try {
      // رابط مؤقت صالح لمدة 120 ثانية فقط
      const { data, error } = await supabase.storage
        .from('results-pdf')
        .createSignedUrl(caseData.pdf_path, 120);

      if (error || !data?.signedUrl) {
        setErrorMsg('تعذر فتح ملف النتيجة حالياً، حاول مرة أخرى.');
        return;
      }

      try {
        const response = await fetch(data.signedUrl);
        if (!response.ok) throw new Error('Failed to fetch PDF');
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.open(blobUrl, '_blank', 'noopener,noreferrer');

        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      } catch {
        window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setErrorMsg('تعذر فتح ملف النتيجة حالياً، حاول مرة أخرى.');
    } finally {
      setOpeningPdf(false);
    }
  }

  const statusInfo = STATUS_CONFIG[caseData?.status] || {
    label: caseData?.status || 'قيد المتابعة',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    accentBorder: 'border-slate-200',
    isReady: String(caseData?.status || '').includes('جاهز'),
  };

  const previewFileName = caseData ? buildResultFileName(caseData) : '';
  const formattedResultDate = caseData ? formatResultDate(caseData) : '';

  return (
    <div
      dir="rtl"
      className="min-h-[75vh] bg-gradient-to-b from-sky-50/50 via-white to-slate-50/50 px-4 py-8 sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-2xl">
        {/* رأس الصفحة */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3.5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 text-white shadow-md shadow-sky-700/15">
            <FileText className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            استعلام عن نتيجة التحليل — معمل الأمل
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
            أدخل رقم الإيصال ورقم الموبايل المسجل لدى المعمل للاطلاع الفوري على حالة التحليل وتنزيل ملف النتيجة بصيغة PDF.
          </p>
        </div>

        {/* فورم البحث */}
        <form
          onSubmit={handleSearch}
          className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/[0.03] sm:p-7"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-slate-700">
                <Hash className="h-4 w-4 text-sky-600" />
                <span>رقم الإيصال</span>
              </label>
              <input
                type="text"
                required
                value={receiptNo}
                onChange={(e) => setReceiptNo(e.target.value)}
                placeholder="مثال: 1234"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-600/10"
              />
            </div>

            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-slate-700">
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                <span>رقم الموبايل المسجل</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-600/10"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-l from-sky-700 to-sky-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md shadow-sky-700/20 transition hover:from-sky-800 hover:to-sky-700 focus:outline-none focus:ring-4 focus:ring-sky-600/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? 'جاري التحقق من البيانات...' : 'عرض النتيجة'}</span>
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-bold text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* مربع عرض النتيجة */}
        {caseData && (
          <div
            ref={resultCardRef}
            className={`mt-7 scroll-mt-24 overflow-hidden rounded-3xl border ${statusInfo.accentBorder} bg-white shadow-xl shadow-slate-900/[0.04]`}
          >
            {/* الهيدر العلوي للنتيجة */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-l from-sky-50/70 via-white to-emerald-50/50 px-6 py-5">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                  <span>بيانات المريض</span>
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {caseData.patient_name}
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold shadow-2xs ${statusInfo.badgeClass}`}
              >
                {statusInfo.isReady ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
                <span>{statusInfo.label}</span>
              </span>
            </div>

            {/* تفاصيل الإيصال والفرع وتاريخ السحب / النتيجة والتحاليل */}
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Hash className="h-4 w-4 text-sky-600" />
                  <span>رقم الإيصال</span>
                </div>
                <p className="mt-1.5 text-base font-extrabold text-slate-900">
                  #{caseData.receipt_no}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Building2 className="h-4 w-4 text-teal-600" />
                  <span>الفرع</span>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-slate-800">
                  {BRANCH_NAMES[caseData.branch_id] || caseData.branch_id}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:col-span-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Calendar className="h-4 w-4 text-amber-600" />
                  <span>تاريخ السحب / النتيجة</span>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-slate-800">
                  {formattedResultDate}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:col-span-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <FlaskConical className="h-4 w-4 text-indigo-600" />
                  <span>التحاليل المطلوبة</span>
                </div>
                <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-800">
                  {Array.isArray(caseData.tests)
                    ? caseData.tests.join(' • ')
                    : caseData.tests}
                </p>
              </div>
            </div>

            {/* صندوق ملف النتيجة PDF */}
            <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-5">
              {caseData.pdf_path ? (
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold text-emerald-800">
                      ملف النتيجة جاهز للفتح والتحميل
                    </p>
                    <p className="text-xs font-semibold text-slate-600">
                      تاريخ السحب / النتيجة:{' '}
                      <span className="font-bold text-slate-800">{formattedResultDate}</span>
                    </p>
                    <p className="break-all text-xs font-semibold text-slate-600">
                      اسم الملف:{' '}
                      <span className="font-bold text-slate-800">{previewFileName}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenPdf}
                    disabled={openingPdf}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" />
                    <span>{openingPdf ? 'جاري تجهيز الملف...' : 'فتح / تحميل النتيجة'}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-xs font-bold text-slate-500">
                  لم يتم إرفاق ملف PDF لهذه الحالة بعد. يُرجى المحاولة لاحقاً أو مراجعة الفرع.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}