'use client';

import { useEffect, useState } from 'react';
import { UserPlus, UserRound, ShieldOff, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';

type Member = {
  id: string; email: string; full_name: string; role: string; account_status: string;
  assignments?: { event_id: string; station_id: string }[];
};

export function TeamContent() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', full_name: '' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useNavigationData({ loading, error, hasData: members.length > 0 || (!loading && !error) });

  async function load(signal?: AbortSignal) {
    setLoading(true); setError(null);
    try {
      const response = await fetch('/api/team', { cache: 'no-store', signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Team Management tidak tersedia untuk paket ini.');
      if (signal?.aborted) return;
      setMembers(data.members ?? []);
    } catch (cause) { if (!signal?.aborted) setError(cause instanceof Error ? cause.message : 'Gagal memuat anggota tim.'); }
    finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, []);

  async function invite(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(null); setMessage(null);
    try {
      const response = await fetch('/api/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Operator gagal dibuat.');
      setForm({ email: '', full_name: '' }); setMessage('Undangan operator berhasil dikirim.'); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Operator gagal dibuat.'); }
    finally { setSaving(false); }
  }

  async function toggle(member: Member) {
    const account_status = member.account_status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      const response = await fetch(`/api/team/${member.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account_status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Status operator gagal diubah.');
      setMembers(current => current.map(item => item.id === member.id ? data.member : item));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Status operator gagal diubah.'); }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm text-foreground-secondary">Business entitlement</p><h1 className="text-3xl font-bold">Team Management</h1><p className="mt-1 max-w-2xl text-sm text-foreground-secondary">Operator hanya dapat mengakses event dan station yang ditugaskan.</p></div>
        <UserRound className="h-8 w-8 text-primary" aria-hidden="true" />
      </div>
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error/10 p-4 text-sm"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Coba lagi</Button></div>}
      {message && <div role="status" className="rounded-xl border border-success/30 bg-success/10 p-4 text-sm">{message}</div>}
      <form onSubmit={invite} className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-sm">Nama<input required value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2" /></label>
        <label className="text-sm">Email<input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2" /></label>
        <Button type="submit" disabled={saving} className="self-end gap-2"><UserPlus className="h-4 w-4" />{saving ? 'Mengirim...' : 'Undang operator'}</Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        {loading && !members.length ? <DashboardSkeleton variant="table" /> : members.length === 0 ? <p className="p-6 text-sm text-foreground-secondary">Belum ada operator.</p> : <table className="w-full min-w-[650px] text-left text-sm"><caption className="sr-only">Daftar operator tenant</caption><thead className="border-b border-border text-foreground-secondary"><tr><th scope="col" className="px-4 py-3">Nama</th><th scope="col" className="px-4 py-3">Email</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Assignment</th><th scope="col" className="px-4 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-border">{members.map(member => <tr key={member.id}><td className="px-4 py-3 font-medium">{member.full_name}</td><td className="px-4 py-3">{member.email}</td><td className="px-4 py-3">{member.account_status}</td><td className="px-4 py-3">{member.assignments?.length ? `${member.assignments.length} station` : 'Belum ditugaskan'}</td><td className="px-4 py-3"><Button type="button" size="sm" variant="outline" onClick={() => void toggle(member)} className="gap-2">{member.account_status === 'ACTIVE' ? <ShieldOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{member.account_status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}</Button></td></tr>)}</tbody></table>}
      </div>
    </section>
  );
}
