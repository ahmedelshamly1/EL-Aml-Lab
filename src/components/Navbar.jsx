import React from 'react';
import {
  FileCheck2,
  CalendarClock,
  Tag,
  Stethoscope,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import LabLogo from './LabLogo';
import { getSiblingSiteUrl } from '../utils/hostMode';

const PATIENT_TABS = [
  { id: 'results', label: 'نتيجتي', icon: FileCheck2 },
  { id: 'booking', label: 'حجز معاد', icon: CalendarClock },
  { id: 'prices', label: 'الأسعار', icon: Tag },
  { id: 'doctor', label: 'للأطباء', icon: Stethoscope },
];

function buildPatientHashUrl(target = 'patient') {
  if (typeof window === 'undefined') return '#/results';

  const fallbackUrl = getSiblingSiteUrl(target);
  try {
    const url = new URL(fallbackUrl, window.location.origin);
    if (target === 'patient') {
      url.searchParams.delete('mode');
      url.hash = '#/results';
    }
    return url.toString();
  } catch {
    return `${window.location.origin}${window.location.pathname}#/results`;
  }
}

export default function Navbar({
  activeTab,
  onChangeTab,
  adminMode,
  labInfo = null,
  branches = [],
}) {
  const labName = labInfo?.name || 'معمل التحاليل الطبية';
  const cityName = labInfo?.city || '';
  const branchesText =
    branches.length > 0 ? branches.map((b) => b.name).join(' • ') : '';

  const subtitle = adminMode
    ? cityName
      ? `بوابة الإدارة والموظفة — ${cityName}`
      : 'بوابة الإدارة والموظفة'
    : [cityName, branchesText].filter(Boolean).join(' — ');

  const patientSiteHref = buildPatientHashUrl('patient');

  function handlePatientSiteClick(e) {
    // اترك الفتح في تبويب جديد أو نافذة جديدة يعمل بشكل طبيعي
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }

    e.preventDefault();
    window.location.assign(patientSiteHref);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => onChangeTab(adminMode ? 'admin' : 'results')}
          className="flex items-center gap-3 text-right focus:outline-none"
        >
          <LabLogo size={48} />
          <div>
            <div className="text-lg font-extrabold text-slate-900 sm:text-xl">
              {labName}
            </div>
            {subtitle && (
              <div className="text-sm font-semibold text-lab-green">
                {subtitle}
              </div>
            )}
          </div>
        </button>

        {adminMode ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-lab-blue px-3.5 py-2 text-sm font-extrabold text-white">
              <ShieldCheck className="h-5 w-5" />
              <span>لوحة الإدارة</span>
            </span>
            <a
              href={patientSiteHref}
              onClick={handlePatientSiteClick}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-sm font-bold text-slate-800 hover:bg-blue-50 hover:text-lab-blue"
            >
              <ExternalLink className="h-4 w-4" />
              <span>موقع المرضى</span>
            </a>
          </div>
        ) : (
          <nav
            aria-label="التنقل الرئيسي"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
          >
            {PATIENT_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition sm:text-base ${
                    active
                      ? 'bg-lab-blue text-white shadow-sm'
                      : 'bg-slate-100 text-slate-800 hover:bg-blue-50 hover:text-lab-blue'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}