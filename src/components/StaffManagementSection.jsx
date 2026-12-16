import React, { useEffect, useState } from 'react';
import { Users, UserPlus, Pencil, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

export default function StaffManagementSection({ branches = [], notify }) {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('branch_staff');
  const [branchId, setBranchId] = useState(branches[0]?.id || 'galaa');

  const [editingStaff, setEditingStaff] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState('branch_staff');
  const [editBranchId, setEditBranchId] = useState('');
  const [editActive, setEditActive] = useState(true);

  async function callStaffFunction(body) {
    const { data, error } = await supabase.functions.invoke('manage-staff', {
      body,
    });
    if (error) {
      throw new Error(error.message || 'تعذر الاتصال بخدمة إدارة الموظفين.');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return data;
  }

  async function loadStaff() {
    setLoading(true);
    try {
      const res = await callStaffFunction({ action: 'list' });
      setStaffList(res.staff || []);
    } catch (err) {
      notify?.(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStaff();
  }, []);

  useEffect(() => {
    if (!branchId && branches[0]?.id) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  async function handleCreateStaff(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await callStaffFunction({
        action: 'create',
        fullName,
        email,
        password,
        role,
        branchId: role === 'owner' ? null : branchId,
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('branch_staff');
      notify?.('تم إنشاء حساب الموظف بنجاح.');
      await loadStaff();
    } catch (err) {
      notify?.(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(member) {
    setEditingStaff(member);
    setEditName(member.full_name || '');
    setEditEmail(member.email || '');
    setEditPassword('');
    setEditRole(member.role || 'branch_staff');
    setEditBranchId(member.branch_id || branches[0]?.id || '');
    setEditActive(member.is_active !== false);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingStaff) return;
    setSaving(true);
    try {
      await callStaffFunction({
        action: 'update',
        userId: editingStaff.id,
        fullName: editName,
        email: editEmail,
        password: editPassword || undefined,
        role: editRole,
        branchId: editRole === 'owner' ? null : editBranchId,
        isActive: editActive,
      });
      setEditingStaff(null);
      setEditPassword('');
      notify?.('تم تحديث بيانات الحساب بنجاح.');
      await loadStaff();
    } catch (err) {
      notify?.(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStaff(member) {
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف حساب "${member.full_name}" (${member.email}) نهائياً؟`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      await callStaffFunction({
        action: 'delete',
        userId: member.id,
      });
      notify?.(`تم حذف حساب ${member.full_name} نهائياً.`);
      await loadStaff();
    } catch (err) {
      notify?.(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <Users className="h-6 w-6 text-lab-blue" />
        <h2 className="text-xl font-extrabold text-slate-900">
          6) إدارة حسابات الموظفين ({staffList.length})
        </h2>
      </div>

      <form onSubmit={handleCreateStaff} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="اسم الموظف"
          className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="البريد الإلكتروني"
          className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="كلمة المرور (6 أحرف+)"
          className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
        >
          <option value="branch_staff">موظف فرع</option>
          <option value="owner">مدير</option>
        </select>
        {role === 'branch_staff' ? (
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex items-center rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-500">
            صلاحية كل الفروع
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-lab-blue px-4 py-2 text-sm font-extrabold text-white hover:bg-lab-blue-dark disabled:opacity-60 lg:col-span-5 lg:w-fit"
        >
          <UserPlus className="h-4 w-4" />
          <span>{saving ? 'جاري التنفيذ...' : 'إنشاء حساب موظف'}</span>
        </button>
      </form>

      {editingStaff && (
        <form
          onSubmit={handleSaveEdit}
          className="space-y-3 rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">
              تعديل بيانات: {editingStaff.full_name}
            </h3>
            <button
              type="button"
              onClick={() => setEditingStaff(null)}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="الاسم"
              className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="البريد الإلكتروني الجديد"
              className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
            <input
              type="password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="باسورد جديد (اتركه فارغاً لعدم التغيير)"
              className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            >
              <option value="branch_staff">موظف فرع</option>
              <option value="owner">مدير</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {editRole === 'branch_staff' && (
                <select
                  value={editBranchId}
                  onChange={(e) => setEditBranchId(e.target.value)}
                  className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}

              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>الحساب نشط</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-lab-green px-4 py-2 text-sm font-extrabold text-white hover:bg-lab-green-dark disabled:opacity-60"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm font-bold text-slate-500">جاري تحميل الحسابات...</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {staffList.map((member) => {
            const branchLabel =
              branches.find((b) => b.id === member.branch_id)?.name ||
              member.branch_id ||
              'كل الفروع';

            return (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    {member.full_name}{' '}
                    <span className="text-xs font-bold text-slate-500">
                      ({member.email})
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-600">
                    {member.role === 'owner' ? 'مدير' : `موظف فرع — ${branchLabel}`} •{' '}
                    {member.is_active === false ? 'موقوف' : 'نشط'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(member)}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-extrabold text-lab-blue hover:bg-blue-100"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDeleteStaff(member)}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>حذف نهائي</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}