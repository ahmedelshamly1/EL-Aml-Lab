import React, { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import ResultsPage from './components/ResultsPage';
import BookingPage from './components/BookingPage';
import PricesPage from './components/PricesPage';
import DoctorPortalPage from './components/DoctorPortalPage';
import AdminPage from './components/AdminPage';
import {
  fetchAllLabData,
  syncBookingsToSupabase,
  syncCasesToSupabase,
  syncDoctorsToSupabase,
  syncPricesToSupabase,
} from './services/labService';
import { supabase, isSupabaseConfigured } from './lib/supabaseClient';
import { isAdminHost } from './utils/hostMode';

const VALID_TABS = ['results', 'booking', 'prices', 'doctor', 'admin'];

function parseHashTab(adminMode) {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (raw === 'patient') return 'results';
  if (VALID_TABS.includes(raw)) {
    if (raw === 'admin' && !adminMode) return 'results';
    return raw;
  }
  return adminMode ? 'admin' : 'results';
}

function setHashForTab(tab) {
  if (!tab) return;
  const targetHash = `#/${tab}`;
  if (window.location.hash !== targetHash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${targetHash}`);
  }
}

export default function App() {
  const adminMode = isAdminHost();
  const [activeTab, setActiveTab] = useState(() => parseHashTab(adminMode));
  const [cases, setCases] = useState([]);
  const [prices, setPrices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [labInfo, setLabInfo] = useState(null);
  const [branches, setBranches] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [selectedTest, setSelectedTest] = useState(null);

  // مزامنة الهاش عند التحميل وعند تغيير hashchange
  useEffect(() => {
    const syncFromHash = () => {
      setActiveTab(parseHashTab(adminMode));
    };

    if (!window.location.hash) {
      setHashForTab(activeTab);
    }

    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [adminMode]);

  function handleChangeTab(nextTab) {
    setActiveTab(nextTab);
    setHashForTab(nextTab);
  }

  useEffect(() => {
    let mounted = true;

    const refreshFromDb = () => {
      fetchAllLabData().then((data) => {
        if (!mounted || !data) return;
        setCases(data.cases || []);
        setPrices(data.prices || []);
        setBookings(data.bookings || []);
        setDoctors(data.doctors || []);
        if (data.labInfo) setLabInfo(data.labInfo);
        if (data.branches) setBranches(data.branches);
        if (data.timeSlots) setTimeSlots(data.timeSlots);
      });
    };

    refreshFromDb();

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('lab-realtime-sync')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'cases' },
          refreshFromDb
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'prices' },
          refreshFromDb
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'bookings' },
          refreshFromDb
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'doctors' },
          refreshFromDb
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lab_settings' },
          refreshFromDb
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'time_slots' },
          refreshFromDb
        )
        .subscribe();
    }

    return () => {
      mounted = false;
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  async function updateCases(next, deletedReceiptNo = null) {
    setCases(next);
    if (typeof syncCasesToSupabase === 'function') {
      return await syncCasesToSupabase(next, deletedReceiptNo);
    }
    return { ok: true };
  }

  function updatePrices(next, deletedId = null) {
    setPrices(next);
    syncPricesToSupabase(next, deletedId);
  }

  function updateDoctors(next, deletedCode = null) {
    setDoctors(next);
    syncDoctorsToSupabase(next, deletedCode);
  }

  function updateBookings(next, deletedIds = []) {
    setBookings(next);
    syncBookingsToSupabase(next, deletedIds);
  }

  function addBooking(booking) {
    const next = [booking, ...bookings];
    updateBookings(next);
  }

  function handleBookTest(testItem) {
    setSelectedTest(testItem || null);
    handleChangeTab('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        adminMode={adminMode}
        labInfo={labInfo}
        branches={branches}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        {adminMode ? (
          <AdminPage
            cases={cases}
            prices={prices}
            bookings={bookings}
            doctors={doctors}
            branches={branches}
            labInfo={labInfo}
            timeSlots={timeSlots}
            onUpdateCases={updateCases}
            onUpdatePrices={updatePrices}
            onUpdateDoctors={updateDoctors}
            onUpdateBookings={updateBookings}
          />
        ) : (
          <>
            {activeTab === 'results' && (
              <ResultsPage
                cases={cases}
                branches={branches}
                labInfo={labInfo}
                onGoBooking={() => handleBookTest(null)}
              />
            )}

            {activeTab === 'booking' && (
              <BookingPage
                bookings={bookings}
                branches={branches}
                timeSlots={timeSlots}
                onAddBooking={addBooking}
                selectedTest={selectedTest}
              />
            )}

            {activeTab === 'prices' && (
              <PricesPage
                prices={prices}
                onGoBooking={handleBookTest}
              />
            )}

            {activeTab === 'doctor' && (
              <DoctorPortalPage cases={cases} doctors={doctors} />
            )}
          </>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-center text-sm font-bold text-slate-600">
        {labInfo?.name || 'معمل الأمل للتحاليل الطبية'} —{' '}
        {labInfo?.city || 'طنطا'}
        {labInfo?.hotline ? (
          <>
            {' '}
- للاستفسار: <span dir="ltr">{labInfo.hotline}</span>
          </>
        ) : null}
      </footer>
    </div>
  );
}