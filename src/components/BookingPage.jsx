import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Info } from 'lucide-react';
import { todayISO } from '../utils/date';
import { normalizePhone } from '../utils/storage';

export default function BookingPage({
  bookings,
  branches = [],
  timeSlots = [],
  onAddBooking,
  selectedTest,
}) {
  const [branchId, setBranchId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [slotId, setSlotId] = useState('07:30');
  const [fasting, setFasting] = useState(true);
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [testNote, setTestNote] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  useEffect(() => {
    if (!slotId && timeSlots.length > 0) {
      setSlotId(timeSlots[0].id);
    }
  }, [timeSlots, slotId]);

  useEffect(() => {
    if (!selectedTest) return;
    setTestNote(`${selectedTest.name} (${selectedTest.code})`);
    if (selectedTest.fasting && !selectedTest.fasting.includes('لا يشترط')) {
      setFasting(true);
    } else {
      setFasting(false);
    }
  }, [selectedTest]);

  const selectedSlot = timeSlots.find((s) => s.id === slotId);

  function handleSubmit(e) {
    e.preventDefault();
    const activeBranchId = branchId || branches[0]?.id || 'stad';
    const activeSlotId = slotId || timeSlots[0]?.id || '07:30';

    const booking = {
      id: `BK-${Math.floor(100 + Math.random() * 900)}`,
      patientName: patientName.trim(),
      phone: normalizePhone(phone),
      branchId: activeBranchId,
      date,
      slotId: activeSlotId,
      fasting,
      testNote: testNote.trim() || 'تحاليل عامة',
    };
    onAddBooking(booking);
    setConfirmed(booking);
    setPatientName('');
    setPhone('');
    setTestNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="space-y-6">
      {confirmed && (
        <div
          role="status"
          className="fixed top-20 left-1/2 z-50 w-[92%] max-w-lg -translate-x-1/2 rounded-2xl border-2 border-emerald-400 bg-lab-green px-5 py-4 text-white shadow-xl"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="text-base font-extrabold">
              تم الحجز بنجاح! رقم الحجز: {confirmed.id}
            </div>
            <button
              type="button"
              onClick={() => setConfirmed(null)}
              className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold hover:bg-white/30"
            >
              إغلاق
            </button>
          </div>
          <p className="mt-1 text-sm font-bold text-emerald-50">
            {confirmed.patientName} —{' '}
            {branches.find((b) => b.id === confirmed.branchId)?.name} —{' '}
            {timeSlots.find((s) => s.id === confirmed.slotId)?.label}
          </p>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <CalendarClock className="h-8 w-8 text-lab-blue" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              حجز معاد سحب عينة
            </h1>
            <p className="text-base text-slate-600">
              اختار الفرع والمعاد اللي يريحك عشان تدخل على طول من غير طابور.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 p-4 text-sm font-bold text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>
            أكتر وقت زحمة بيكون من 8:00 لـ 10:00 صباحاً. لو صايم، فترة{' '}
            <strong>7:30 ص</strong> أو <strong>10:15 ص</strong> أهدى وأسرع بكتير.
          </span>
        </div>
      </div>

      {confirmed && (
        <div className="space-y-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-6 text-emerald-950">
          <div className="flex items-center gap-2 text-xl font-extrabold">
            <CheckCircle2 className="h-7 w-7 text-lab-green" />
            <span>تم تأكيد حجزك — رقم {confirmed.id}</span>
          </div>
          <p className="text-base font-bold">
            {confirmed.patientName} •{' '}
            {branches.find((b) => b.id === confirmed.branchId)?.name} •{' '}
            {confirmed.date} (
            {timeSlots.find((s) => s.id === confirmed.slotId)?.label})
          </p>
          {confirmed.fasting && (
            <p className="text-sm font-bold text-emerald-900">
              تذكير الصيام: اشرب مياه عادي، وامتنع عن الأكل والمشروبات (شاي/قهوة/عصير) 8–10 ساعات.
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <span className="mb-2 block text-base font-extrabold text-slate-900">
            1) اختار الفرع
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBranchId(b.id)}
                className={`rounded-xl border-2 p-4 text-right transition ${
                  branchId === b.id
                    ? 'border-lab-blue bg-blue-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-lg font-extrabold text-slate-900">
                  {b.name}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-600">
                  {b.address}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="bookDate"
              className="mb-2 block text-base font-extrabold text-slate-900"
            >
              2) اليوم
            </label>
            <input
              id="bookDate"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-bold"
            />
          </div>

          <div>
            <span className="mb-2 block text-base font-extrabold text-slate-900">
              3) هل التحليل محتاج صيام؟
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFasting(true)}
                className={`min-h-[52px] rounded-xl border-2 font-extrabold ${
                  fasting
                    ? 'border-lab-green bg-emerald-50 text-lab-green'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                أيوه (صايم)
              </button>
              <button
                type="button"
                onClick={() => setFasting(false)}
                className={`min-h-[52px] rounded-xl border-2 font-extrabold ${
                  !fasting
                    ? 'border-lab-blue bg-blue-50 text-lab-blue'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                لأ (عادي)
              </button>
            </div>
          </div>
        </div>

        <div>
          <span className="mb-2 block text-base font-extrabold text-slate-900">
            4) اختار المعاد المناسب
          </span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {timeSlots.map((slot) => {
              const count = bookings.filter(
                (b) =>
                  b.branchId === branchId &&
                  b.date === date &&
                  b.slotId === slot.id
              ).length;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSlotId(slot.id)}
                  className={`rounded-xl border-2 p-3 text-right transition ${
                    slotId === slot.id
                      ? 'border-lab-blue bg-blue-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-base font-extrabold text-slate-900">
                    {slot.label}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs font-bold">
                    <span
                      className={
                        slot.peak ? 'text-amber-700' : 'text-lab-green'
                      }
                    >
                      {slot.peak ? 'زحمة متوقعة' : 'هادئ'}
                    </span>
                    <span className="text-slate-500">محجوز: {count}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedSlot?.peak && (
            <p className="mt-2 text-sm font-bold text-amber-800">
              تنبيه: المعاد ده مزدحم غالباً — لو تحب راحة أكتر اختار 7:30 ص أو 10:15 ص.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="bookName"
              className="mb-1.5 block text-base font-extrabold text-slate-900"
            >
              الاسم
            </label>
            <input
              id="bookName"
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="مثال: الحاج محمد علي"
              className="w-full rounded-xl border-2 border-slate-300 px-3.5 py-3 text-base font-bold"
            />
          </div>

          <div>
            <label
              htmlFor="bookPhone"
              className="mb-1.5 block text-base font-extrabold text-slate-900"
            >
              رقم الموبايل
            </label>
            <input
              id="bookPhone"
              type="tel"
              inputMode="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010xxxxxxxx"
              className="w-full rounded-xl border-2 border-slate-300 px-3.5 py-3 text-base font-bold"
            />
          </div>

          <div>
            <label
              htmlFor="bookTest"
              className="mb-1.5 block text-base font-extrabold text-slate-900"
            >
              اسم التحليل (اختياري)
            </label>
            <input
              id="bookTest"
              type="text"
              value={testNote}
              onChange={(e) => setTestNote(e.target.value)}
              placeholder="سكر صائم / غدة..."
              className="w-full rounded-xl border-2 border-slate-300 px-3.5 py-3 text-base font-bold"
            />
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[56px] w-full rounded-xl bg-lab-green px-6 py-3.5 text-lg font-extrabold text-white transition hover:bg-lab-green-dark"
        >
          تأكيد الحجز
        </button>
      </form>
    </section>
  );
}