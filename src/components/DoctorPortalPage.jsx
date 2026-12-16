import React, { useState } from 'react';
import { Stethoscope, Download, Clock, CheckCircle2 } from 'lucide-react';
import { openOrDownloadCasePdf } from '../utils/pdfStore';
import { normalizeDoctorCode } from '../utils/storage';

export default function DoctorPortalPage({ cases, doctors }) {
  const [codeInput, setCodeInput] = useState('');
  const [activeDoctor, setActiveDoctor] = useState(null);
  const [error, setError] = useState('');

  function loginDoctor(code) {
    const clean = normalizeDoctorCode(code);
    const doc = doctors.find((d) => normalizeDoctorCode(d.code) === clean);
    if (!doc) {
      setError('كود الطبيب غير مسجّل. راجع إدارة المعمل للحصول على كودك.');
      setActiveDoctor(null);
      return;
    }
    setError('');
    setCodeInput(doc.code);
    setActiveDoctor(doc);
  }

  function handleSubmit(e) {
    e.preventDefault();
    loginDoctor(codeInput);
  }

  const referredCases = activeDoctor
    ? cases.filter(
        (c) =>
          normalizeDoctorCode(c.doctorCode) ===
          normalizeDoctorCode(activeDoctor.code)
      )
    : [];

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Stethoscope className="h-8 w-8 text-lab-blue" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              بوابة الأطباء المحوّلين
            </h1>
            <p className="text-base text-slate-600">
              كل طبيب يرى نتائج المرضى المحوّلين بكوده فقط.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            dir="ltr"
            required
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="DR-123"
            className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-3 text-lg font-extrabold uppercase"
          />
          <button
            type="submit"
            className="min-h-[54px] rounded-xl bg-lab-blue px-6 py-3 text-base font-extrabold text-white hover:bg-lab-blue-dark"
          >
            دخول الطبيب
          </button>
        </form>
        {error && (
          <p className="mt-3 text-base font-bold text-rose-700">{error}</p>
        )}
      </div>

      {activeDoctor && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                {activeDoctor.name}
              </h2>
              <p className="text-sm font-bold text-slate-600">
                {activeDoctor.specialty} • كود {activeDoctor.code}
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3.5 py-1 text-sm font-extrabold text-lab-blue">
              عدد الحالات: {referredCases.length}
            </span>
          </div>

          {referredCases.length === 0 ? (
            <p className="text-base font-semibold text-slate-600">
              لا توجد حالات محوّلة حالياً.
            </p>
          ) : (
            <div className="space-y-3">
              {referredCases.map((item) => (
                <div
                  key={item.receiptNo}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {item.patientName} — إيصال #{item.receiptNo}
                    </div>
                    <div className="text-sm font-semibold text-slate-600">
                      {item.tests} • {item.date}
                    </div>
                  </div>

                  {item.status === 'ready' ? (
                    <button
                      type="button"
                      onClick={() => openOrDownloadCasePdf(item, 'download')}
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-lab-green px-4 py-2 text-sm font-extrabold text-white hover:bg-lab-green-dark"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <Download className="h-4 w-4" />
                      <span>تنزيل PDF</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-sm font-extrabold text-amber-900">
                      <Clock className="h-4 w-4" />
                      <span>جاري التحليل</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
