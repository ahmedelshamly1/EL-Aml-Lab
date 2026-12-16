import React, { useState } from 'react';
import { Search, Tag } from 'lucide-react';

export default function PricesPage({ prices, onGoBooking }) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = prices.filter(
    (item) =>
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q)
  );

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Tag className="h-8 w-8 text-lab-green" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              أسعار التحاليل وشروط الصيام
            </h1>
            <p className="text-base text-slate-600">
              الأسعار محدثة مباشرة من إدارة المعمل.
            </p>
          </div>
        </div>

        <div className="relative mt-5">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم التحليل: الغدة، صورة دم، TSH، فيتامين د..."
            className="w-full rounded-xl border-2 border-slate-300 py-3.5 pr-12 pl-4 text-base font-bold focus:border-lab-blue focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {item.name}
                  </h2>
                  <span
                    dir="ltr"
                    className="inline-block text-sm font-bold text-slate-500"
                  >
                    {item.code}
                  </span>
                </div>
                <div className="shrink-0 rounded-xl bg-emerald-50 px-3.5 py-2 text-lg font-extrabold text-lab-green">
                  {item.price} ج.م
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-sm font-semibold text-slate-700">
                <div>
                  <strong className="text-slate-900">الصيام:</strong>{' '}
                  {item.fasting}
                </div>
                <div>
                  <strong className="text-slate-900">ظهور النتيجة:</strong>{' '}
                  {item.turnaround}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onGoBooking(item)}
              className="mt-4 min-h-[46px] rounded-xl bg-blue-50 px-4 py-2 text-sm font-extrabold text-lab-blue hover:bg-blue-100"
            >
              احجز التحليل ده
            </button>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-base font-bold text-slate-600">
          مفيش تحليل مطابق لـ "{query}" — جرّب كلمة تانية.
        </div>
      )}
    </section>
  );
}