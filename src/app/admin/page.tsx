'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, LogOut } from 'lucide-react';
import api from '@/lib/api';
import { homeFor, useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const STATS: [key: string, label: string][] = [
  ['total_users', 'Accounts'],
  ['active_students', 'Active students'],
  ['active_counselors', 'Active counsellors'],
  ['total_appointments', 'Bookings'],
  ['pending_sessions', 'Waiting for confirmation'],
  ['completed_sessions', 'Completed sessions'],
  ['anonymous_sessions_active', 'Open anonymous chats'],
  ['anonymous_sessions_today', 'Anonymous chats today'],
  ['crisis_flagged_anonymous', 'Anonymous chats flagged urgent'],
  ['jalibot_conversations', 'JaliBot conversations'],
  ['crisis_flagged_conversations', 'JaliBot chats flagged'],
];

/** Where admins and super admins land: platform numbers, and the way into the full admin. */
export default function AdminHome() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [report, setReport] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);

  const allowed = user?.role === 'admin' || user?.role === 'superadmin';

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/auth/login');
    else if (!allowed) router.replace(homeFor(user.role));
  }, [loading, user, allowed, router]);

  useEffect(() => {
    if (!allowed) return;
    api.get('/api/admin/reports/utilization/').then(({ data }) => setReport(data)).catch(() => setFailed(true));
  }, [allowed]);

  if (loading || !allowed) {
    return <div className="grid min-h-dvh-screen place-items-center text-sm text-muted-foreground" role="status">Loading…</div>;
  }

  return (
    <div className="min-h-dvh-screen bg-background">
      <header className="flex items-center justify-between bg-night px-5 py-4 text-white">
        <p className="font-display text-lg font-bold">Jali<span className="text-marigold">Mind</span>
          <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 align-middle text-[11px] font-medium text-white/70">Admin</span>
        </p>
        <button onClick={logout} className="tap inline-flex items-center gap-2 rounded-full px-3 text-sm text-white/80 hover:bg-white/10">
          <LogOut size={18} aria-hidden /> Sign out
        </button>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <h1 className="font-display text-2xl font-bold">Hello, {user?.first_name || user?.username}</h1>

        <section className="rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border">
          <h2 className="font-display font-bold">Manage JaliMind</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Counsellor applications, users, content and records are managed in the admin on the server.
            It has its own sign-in and needs a staff account.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild variant="cta">
              <a href={`${API_URL}/admin/counselors/counselorapplication/`} target="_blank" rel="noopener noreferrer">
                Review counsellor applications <ExternalLink size={16} className="ml-2" aria-hidden />
              </a>
            </Button>
            <Button asChild variant="soft">
              <a href={`${API_URL}/admin/`} target="_blank" rel="noopener noreferrer">
                Open the full admin <ExternalLink size={16} className="ml-2" aria-hidden />
              </a>
            </Button>
          </div>
        </section>

        <section aria-labelledby="numbers">
          <h2 id="numbers" className="mb-3 font-display font-bold">Platform numbers</h2>
          {failed ? <p role="alert" className="text-sm text-destructive">Could not load the numbers. Refresh to try again.</p>
            : !report ? <p role="status" className="text-sm text-muted-foreground">Loading…</p> : (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {STATS.map(([key, label]) => (
                  <div key={key} className="rounded-2xl bg-card p-4 shadow-soft ring-1 ring-border">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-display text-2xl font-bold">{report[key] ?? 0}</dd>
                  </div>
                ))}
              </dl>
            )}
        </section>
      </main>
    </div>
  );
}
