import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const mapCaseToDb = (c) => ({
    receipt_no: c.receiptNo,
    patient_name: c.patientName,
    phone: c.phone,
    branch_id: c.branchId,
    tests: c.tests,
    status: c.status,
    expected_time: c.expectedTime,
    doctor_code: c.doctorCode || '',
    date: c.date,
    pdf_name: c.pdfName || '',
    pdf_path: c.pdfPath || '',
    has_custom_pdf: Boolean(c.hasCustomPdf),
    summary_rows: c.summaryRows || [],
    uploaded_by_name: c.uploadedByName || null,
    uploaded_by_email: c.uploadedByEmail || null,
    uploaded_at: c.uploadedAt || null,
    deleted_at: c.deletedAt || null,
    deleted_by: c.deletedBy || null,
});

const mapCaseFromDb = (r) => ({
    id: r.id,
    receiptNo: r.receipt_no,
    patientName: r.patient_name,
    phone: r.phone,
    branchId: r.branch_id,
    tests: r.tests,
    status: r.status,
    expectedTime: r.expected_time,
    doctorCode: r.doctor_code || '',
    date: r.date,
    pdfName: r.pdf_name || '',
    pdfPath: r.pdf_path || '',
    hasCustomPdf: Boolean(r.has_custom_pdf),
    summaryRows: r.summary_rows || [],
    uploadedByName: r.uploaded_by_name || '',
    uploadedByEmail: r.uploaded_by_email || '',
    uploadedAt: r.uploaded_at || '',
    deletedAt: r.deleted_at || null,
    deletedBy: r.deleted_by || null,
});

const mapBookingToDb = (b) => ({
    id: b.id,
    patient_name: b.patientName,
    phone: b.phone,
    branch_id: b.branchId,
    date: b.date,
    slot_id: b.slotId,
    fasting: Boolean(b.fasting),
    test_note: b.testNote || 'تحاليل عامة',
    deleted_at: b.deletedAt || null,
    deleted_by: b.deletedBy || null,
});

const mapBookingFromDb = (r) => ({
    id: r.id,
    patientName: r.patient_name,
    phone: r.phone,
    branchId: r.branch_id,
    date: r.date,
    slotId: r.slot_id,
    fasting: Boolean(r.fasting),
    testNote: r.test_note || 'تحاليل عامة',
    deletedAt: r.deleted_at || null,
    deletedBy: r.deleted_by || null,
});

async function writeAuditLog({
    action,
    tableName,
    recordId = null,
    branchId = null,
    details = {},
}) {
    if (!isSupabaseConfigured || !supabase) return;

    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;
    if (!user) return;

    let actorRole = null;
    let actorEmail = user.email || null;

    const { data: profile } = await supabase
        .from('profiles')
        .select('role, email, is_active')
        .eq('id', user.id)
        .single();

    if (profile?.is_active === false) return;
    actorRole = profile?.role || null;
    actorEmail = profile?.email || actorEmail;

    await supabase.from('audit_logs').insert({
        actor_id: user.id,
        actor_email: actorEmail,
        actor_role: actorRole,
        action,
        table_name: tableName,
        record_id: recordId ? String(recordId) : null,
        branch_id: branchId || null,
        details,
    });
}

export async function fetchAllLabData() {
    if (!isSupabaseConfigured || !supabase) {
        return {
            cases: [],
            prices: [],
            bookings: [],
            doctors: [],
            labInfo: null,
            branches: [],
            timeSlots: [],
        };
    }

    const [
        casesRes,
        pricesRes,
        bookingsRes,
        doctorsRes,
        settingsRes,
        slotsRes,
    ] = await Promise.all([
        supabase
            .from('cases')
            .select('*')
            .is('deleted_at', null)
            .order('created_at', { ascending: false }),
        supabase
            .from('prices')
            .select('*')
            .is('deleted_at', null)
            .order('created_at', { ascending: false }),
        supabase
            .from('bookings')
            .select('*')
            .is('deleted_at', null)
            .order('created_at', { ascending: false }),
        supabase
            .from('doctors')
            .select('*')
            .is('deleted_at', null)
            .order('created_at', { ascending: false }),
        supabase.from('lab_settings').select('*').eq('id', 'main').single(),
        supabase.from('time_slots').select('*').order('sort_order', { ascending: true }),
    ]);

    const resolvedCases = casesRes.data ? casesRes.data.map(mapCaseFromDb) : [];
    const resolvedPrices = pricesRes.data || [];
    const resolvedBookings = bookingsRes.data
        ? bookingsRes.data.map(mapBookingFromDb)
        : [];
    const resolvedDoctors = doctorsRes.data || [];

    const settingRow = settingsRes.data;
    const resolvedLabInfo = settingRow
        ? {
            name: settingRow.name,
            city: settingRow.city,
            owner: settingRow.owner,
            hotline: settingRow.hotline,
            adminPin: settingRow.admin_pin,
        }
        : null;

    const resolvedBranches = Array.isArray(settingRow?.branches)
        ? settingRow.branches
        : [];

    const resolvedSlots = (slotsRes.data || []).map((s) => ({
        id: s.id,
        label: s.label,
        peak: Boolean(s.peak),
        fastingFriendly: Boolean(s.fasting_friendly),
    }));

    return {
        cases: resolvedCases,
        prices: resolvedPrices,
        bookings: resolvedBookings,
        doctors: resolvedDoctors,
        labInfo: resolvedLabInfo,
        branches: resolvedBranches,
        timeSlots: resolvedSlots,
    };
}

export async function syncCasesToSupabase(nextCases, archivedReceiptNo = null) {
    if (!isSupabaseConfigured || !supabase) {
        return { ok: false, error: new Error('Supabase غير مهيأ بشكل صحيح.') };
    }

    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id || null;

    if (archivedReceiptNo) {
        const { error: archiveError } = await supabase
            .from('cases')
            .update({
                deleted_at: new Date().toISOString(),
                deleted_by: userId,
            })
            .eq('receipt_no', archivedReceiptNo);

        if (archiveError) {
            return { ok: false, error: archiveError };
        }

        await writeAuditLog({
            action: 'SOFT_DELETE',
            tableName: 'cases',
            recordId: archivedReceiptNo,
            details: { receipt_no: archivedReceiptNo },
        });
    }

    if (Array.isArray(nextCases) && nextCases.length > 0) {
        const activeCases = nextCases.filter((c) => !c.deletedAt);
        if (activeCases.length > 0) {
            const payload = activeCases.map(mapCaseToDb);
            const { error: upsertError } = await supabase
                .from('cases')
                .upsert(payload, { onConflict: 'receipt_no' });

            if (upsertError) {
                return { ok: false, error: upsertError };
            }
        }
    }

    return { ok: true };
}

export async function syncPricesToSupabase(nextPrices, archivedId = null) {
    if (!isSupabaseConfigured || !supabase) return;

    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id || null;

    if (archivedId) {
        await supabase
            .from('prices')
            .update({
                deleted_at: new Date().toISOString(),
                deleted_by: userId,
            })
            .eq('id', archivedId);

        await writeAuditLog({
            action: 'SOFT_DELETE',
            tableName: 'prices',
            recordId: archivedId,
            details: { id: archivedId },
        });
    }

    if (Array.isArray(nextPrices) && nextPrices.length > 0) {
        await supabase.from('prices').upsert(nextPrices, { onConflict: 'id' });
    }
}

export async function syncBookingsToSupabase(nextBookings, archivedIds = []) {
    if (!isSupabaseConfigured || !supabase) return;

    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id || null;

    if (Array.isArray(archivedIds) && archivedIds.length > 0) {
        await supabase
            .from('bookings')
            .update({
                deleted_at: new Date().toISOString(),
                deleted_by: userId,
            })
            .in('id', archivedIds);

        await writeAuditLog({
            action: 'SOFT_DELETE',
            tableName: 'bookings',
            recordId: archivedIds.join(','),
            details: { ids: archivedIds },
        });
    }

    if (Array.isArray(nextBookings) && nextBookings.length > 0) {
        await supabase
            .from('bookings')
            .upsert(nextBookings.map(mapBookingToDb), { onConflict: 'id' });
    }
}

export async function syncDoctorsToSupabase(nextDoctors, archivedCode = null) {
    if (!isSupabaseConfigured || !supabase) return;

    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id || null;

    if (archivedCode) {
        await supabase
            .from('doctors')
            .update({
                deleted_at: new Date().toISOString(),
                deleted_by: userId,
            })
            .eq('code', archivedCode);

        await writeAuditLog({
            action: 'SOFT_DELETE',
            tableName: 'doctors',
            recordId: archivedCode,
            details: { code: archivedCode },
        });
    }

    if (Array.isArray(nextDoctors) && nextDoctors.length > 0) {
        await supabase.from('doctors').upsert(nextDoctors, { onConflict: 'code' });
    }
}

export async function uploadResultPdfToStorage(receiptNo, file, branchId = 'general') {
    if (!isSupabaseConfigured || !supabase || !file) return null;

    const safeReceipt = String(receiptNo || 'case').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeBranch = branchId === 'galaa' || branchId === 'stad' ? branchId : 'general';
    const filePath = `${safeBranch}/${safeReceipt}-${Date.now()}.pdf`;

    const { error } = await supabase.storage
        .from('results-pdf')
        .upload(filePath, file, {
            contentType: 'application/pdf',
            upsert: false,
        });

    if (error) return null;

    await writeAuditLog({
        action: 'UPLOAD_PDF',
        tableName: 'cases',
        recordId: safeReceipt,
        branchId: safeBranch,
        details: { file_name: file.name, pdf_path: filePath },
    });

    return {
        pdfPath: filePath,
        pdfName: file.name,
    };
}

export async function createSignedResultPdfUrl(pdfPath, expiresInSeconds = 120) {
    if (!isSupabaseConfigured || !supabase || !pdfPath) return null;

    const { data, error } = await supabase.storage
        .from('results-pdf')
        .createSignedUrl(pdfPath, expiresInSeconds);

    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
}