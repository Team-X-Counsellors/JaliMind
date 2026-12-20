'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, FileText, X } from 'lucide-react';
import api from '@/lib/api';
import { homeFor, useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

type Application = {
  id: string;
  applicant: { id: number; name: string; email: string; role: string; is_active: boolean };
  licensing_body: string;
  license_number: string;
  years_experience: number;
  specialties: string[];
  languages: string[];
  bio: string;
  has_document: boolean;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
};

const TABS: [value: string, label: string][] = [
  ['pending', 'Waiting for review'],
  ['approved', 'Approved'],
  ['rejected', 'Not approved'],
];

/** Counsellor applications: read the licence, then approve or reject. Admins and super admins only. */
export default function ApplicationsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('pending');
  const [items, setItems] = useState<Application[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const allowed = user?.role === 'admin' || user?.role === 'superadmin';

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/auth/login');
    else if (!allowed) router.replace(homeFor(user.role));
  }, [loading, user, allowed, router]);

  const load = useCallback(() => {
    setItems(null);
    api.get('/api/admin/counselor-applications/', { params: { status: tab } })
      .then(({ data }) => setItems(data))
      .catch(() => setError('Could not load applications.'));
  }, [tab]);

  useEffect(() => { if (allowed) load(); }, [allowed, load]);

  async function openDocument(id: string) {
    try {
      const { data } = await api.get(`/api/admin/counselor-applications/${id}/document/`, { responseType: 'blob' });
      window.open(URL.createObjectURL(data), '_blank', 'noopener');
    } catch {
      setError('Could not open the document.');
    }
  }

  async function decide(a: Application, action: 'approve' | 'reject') {
    const note = action === 'reject' ? window.prompt('Reason shown to the applicant (optional):') : '';
    if (note === null) return;
    if (action === 'approve' && !window.confirm(
      `Are you sure you want to approve ${a.applicant.name} (${a.applicant.email})? They get counsellor access and students can find them.`,
    )) return;
    setBusy(a.id); setError('');
    try {
      await api.post(`/api/admin/counselor-applications/${a.id}/${action}/`, { note });
      load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'That did not work.');
    } finally {
      setBusy('');
    }
  }

  if (loading || !allowed) {
    return <div className="grid min-h-dvh-screen place-items-center text-sm text-muted-foreground" role="status">Loading…</div>;
  }

  return (
    <div className="min-h-dvh-screen bg-background">
      <header className="flex items-center gap-3 bg-night px-5 py-4 text-white">
        <Link href="/admin" aria-label="Back to admin" className="tap grid place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={20} /></Link>
        <p className="font-display text-lg font-bold">Counsellor applications</p>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap gap-2" role="tablist">
          {TABS.map(([value, label]) => (
            <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
              className={`tap rounded-full px-4 text-sm font-medium ring-1 ring-border ${tab === value ? 'bg-night text-white' : 'bg-card'}`}>
              {label}
            </button>
          ))}
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {items === null && !error && <p className="text-sm text-muted-foreground" role="status">Loading…</p>}
        {items?.length === 0 && <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-border">Nothing here.</p>}

        {items?.map((a) => (
          <article key={a.id} className="space-y-3 rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display font-bold">{a.applicant.name}</h2>
                <p className="text-sm text-muted-foreground">{a.applicant.email}</p>
              </div>
              <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div><dt className="inline text-muted-foreground">Licensing body: </dt><dd className="inline">{a.licensing_body}</dd></div>
              <div><dt className="inline text-muted-foreground">Licence number: </dt><dd className="inline">{a.license_number}</dd></div>
              <div><dt className="inline text-muted-foreground">Experience: </dt><dd className="inline">{a.years_experience} years</dd></div>
              <div><dt className="inline text-muted-foreground">Languages: </dt><dd className="inline">{a.languages.join(', ')}</dd></div>
              <div className="sm:col-span-2"><dt className="inline text-muted-foreground">Areas: </dt><dd className="inline">{a.specialties.join(', ')}</dd></div>
            </dl>
            <p className="text-sm">{a.bio}</p>
            {a.review_note && <p className="text-sm text-muted-foreground">Note: {a.review_note}</p>}
            <div className="flex flex-wrap gap-2">
              {a.has_document && (
                <Button variant="soft" onClick={() => openDocument(a.id)}><FileText size={16} className="mr-2" aria-hidden />View licence</Button>
              )}
              {a.status === 'pending' && (
                <>
                  <Button variant="cta" disabled={busy === a.id} onClick={() => decide(a, 'approve')}><Check size={16} className="mr-2" aria-hidden />Approve</Button>
                  <Button variant="soft" disabled={busy === a.id} onClick={() => decide(a, 'reject')}><X size={16} className="mr-2" aria-hidden />Reject</Button>
                </>
              )}
            </div>
          </article>
        ))}
      </main>
    </div>
  );
}
