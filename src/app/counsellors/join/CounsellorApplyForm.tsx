'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import api from '@/lib/api';
import { homeFor, useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthShell from '@/components/AuthShell';

interface Application { status: 'pending' | 'approved' | 'rejected'; review_note: string }

const EMPTY = {
  first_name: '', last_name: '', email: '', password: '',
  licensing_body: '', license_number: '', years_experience: '', specialties: '', languages: '', bio: '',
};
type Field = keyof typeof EMPTY;

const list = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

// Username is internal; people sign in with email, so we derive a unique one for them.
function makeUsername(email: string) {
  const base = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').slice(0, 18) || 'counsellor';
  return `${base}${Math.random().toString(36).slice(2, 6)}`;
}

const LABELS: Record<string, string> = {
  first_name: 'First name', last_name: 'Last name', email: 'Email', password: 'Password',
  licensing_body: 'Licensing body', license_number: 'Licence number', years_experience: 'Years of experience',
  specialties: 'Areas you support', languages: 'Languages', bio: 'About you', consent_given: 'Privacy policy', age_confirmed: 'Age',
  document: 'Licence document',
};

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

/** Turn the API's error shape into one line that names the field. */
function errorText(err: unknown) {
  const res = (err as { response?: { status?: number; data?: Record<string, unknown> } })?.response;
  if (res?.status === 429) return 'Too many tries. Wait a minute and send it again.';
  const entry = res?.data ? Object.entries(res.data)[0] : null;
  if (!entry) return 'We could not send your application. Check your connection and try again.';
  const [key, value] = entry;
  const message = [value].flat(2)[0];
  const text = typeof message === 'string' ? message : Object.values(message ?? {}).flat()[0];
  if (typeof text !== 'string') return 'Check your details and try again.';
  return LABELS[key] ? `${LABELS[key]}: ${text}` : text;
}

export default function CounsellorApplyForm() {
  const { user, loading: authLoading, startSession } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [consent, setConsent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  // undefined = not loaded yet, null = never applied
  const [application, setApplication] = useState<Application | null | undefined>(undefined);
  const [reapply, setReapply] = useState(false);
  const [document, setDocument] = useState<File | null>(null);
  const [emails, setEmails] = useState(false); // is the server set up to send mail?

  const isStudent = user?.role === 'student';

  useEffect(() => {
    if (!isStudent) return;
    let cancelled = false;
    api.get('/api/counselors/apply/')
      .then(({ data }) => {
        if (!cancelled) { setApplication(data.application); setEmails(data.email_notifications); }
      })
      // The form still works if this fails; the server refuses a duplicate.
      .catch(() => { if (!cancelled) setApplication(null); });
    return () => { cancelled = true; };
  }, [isStudent]);

  const set = (k: Field, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const required: Field[] = [
      ...(user ? [] : (['first_name', 'last_name', 'email', 'password'] as Field[])),
      'licensing_body', 'license_number', 'years_experience', 'specialties', 'languages', 'bio',
    ];
    const missing = required.find((k) => !form[k].trim());
    if (missing) { setError(`Please fill in: ${LABELS[missing]}.`); return; }
    if (!document) { setError('Please attach your licence document.'); return; }
    if (document.size > MAX_DOCUMENT_BYTES) { setError('The licence file must be 5 MB or smaller.'); return; }
    if (!user && form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    if (!user && !consent) { setError('Please tick the box to confirm your age and agree to the privacy policy.'); return; }

    const details = {
      licensing_body: form.licensing_body.trim(),
      license_number: form.license_number.trim(),
      years_experience: Number(form.years_experience),
      specialties: list(form.specialties),
      languages: list(form.languages),
      bio: form.bio.trim(),
    };
    const account = user ? {} : {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim(),
      username: makeUsername(form.email),
      password: form.password,
      password_confirm: form.password,
      consent_given: true,
      age_confirmed: true,
    };
    // A file has to travel as multipart; lists become repeated fields.
    const body = new FormData();
    Object.entries({ ...account, ...details }).forEach(([key, value]) => {
      [value].flat().forEach((item) => body.append(key, String(item)));
    });
    body.append('document', document);
    setSending(true);
    try {
      const { data } = await api.post('/api/counselors/apply/', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setApplication(data.application);
      setEmails(data.email_notifications);
      setReapply(false);
      if (data.access) startSession(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const title = 'Register as a counsellor';
  const subtitle = 'For licensed counsellors. We check your licence before your account is opened.';

  if (authLoading || (isStudent && application === undefined)) {
    return (
      <AuthShell title={title} subtitle={subtitle}>
        <p role="status" className="text-sm text-muted-foreground">Loading…</p>
      </AuthShell>
    );
  }

  if (user && !isStudent) {
    const counsellor = user.role === 'counselor';
    return (
      <AuthShell title={title} subtitle={subtitle}>
        <p className="text-sm">{counsellor ? 'Your counsellor account is already active.' : 'Administrator accounts cannot apply. Sign out and use a different account.'}</p>
        <Button asChild variant="cta" size="lg" className="mt-5 w-full">
          <Link href={homeFor(user.role)}>{counsellor ? 'Open my workspace' : 'Open the admin page'}</Link>
        </Button>
      </AuthShell>
    );
  }

  if (application && !reapply) {
    const rejected = application.status === 'rejected';
    const approved = application.status === 'approved';
    return (
      <AuthShell title={title} subtitle={subtitle}>
        <div role="status" className="rounded-2xl border border-border bg-secondary/60 p-5">
          <h2 className="font-display text-xl font-bold">
            {rejected ? 'Your application was not approved' : approved ? 'Your application was approved' : 'Your application is waiting for review'}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {rejected
              ? 'You can correct your details and apply again.'
              : approved
                ? 'Your account does not have counsellor access right now. Contact us if you expected it to.'
                : `We are checking your licence. ${emails ? 'We will email you the result. You can also sign in' : 'Sign in'} later and open this page to see it.`}
          </p>
          {application.review_note && <p className="mt-3 text-sm"><span className="font-semibold">Reviewer note:</span> {application.review_note}</p>}
        </div>
        {rejected ? (
          <Button variant="cta" size="lg" className="mt-5 w-full" onClick={() => setReapply(true)}>Apply again</Button>
        ) : (
          <Button asChild variant="soft" size="lg" className="mt-5 w-full">
            <Link href={approved ? '/contact' : '/'}>{approved ? 'Contact us' : 'Back to home'}</Link>
          </Button>
        )}
      </AuthShell>
    );
  }

  const input = (k: Field, extra: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{LABELS[k]}</Label>
      <Input id={k} value={form[k]} onChange={(e) => set(k, e.target.value)} required aria-describedby={hint ? `${k}-hint` : undefined} {...extra} />
      {hint && <p id={`${k}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <AuthShell title={title} subtitle={subtitle}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {user ? (
          <p className="text-sm text-muted-foreground">Applying with <span className="font-semibold">{user.email}</span>.</p>
        ) : (
          <fieldset className="space-y-4">
            <legend className="mb-3 font-display text-lg font-bold">Your account</legend>
            {input('first_name', { autoComplete: 'given-name' })}
            {input('last_name', { autoComplete: 'family-name' })}
            {input('email', { type: 'email', inputMode: 'email', autoComplete: 'email' })}
            <div className="space-y-1.5">
              <Label htmlFor="password">{LABELS.password}</Label>
              <div className="relative">
                <Input id="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => set('password', e.target.value)} required autoComplete="new-password" aria-describedby="password-hint" className="pr-12" />
                <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="tap absolute right-1 top-1/2 flex -translate-y-1/2 items-center justify-center text-muted-foreground">
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <p id="password-hint" className="text-xs text-muted-foreground">At least 8 characters.</p>
            </div>
          </fieldset>
        )}

        <fieldset className="space-y-4">
          <legend className="mb-3 pt-2 font-display text-lg font-bold">Your practice</legend>
          {input('licensing_body', { placeholder: 'The body that issued your licence' })}
          {input('license_number')}
          <div className="space-y-1.5">
            <Label htmlFor="document">{LABELS.document}</Label>
            <input id="document" type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              aria-describedby="document-hint" onChange={(e) => setDocument(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border-2 border-input bg-card px-3 py-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-4 file:py-2 file:font-semibold" />
            <p id="document-hint" className="text-xs text-muted-foreground">PDF, JPG or PNG, up to 5 MB. Only admins can open it.</p>
          </div>
          {input('years_experience', { type: 'number', inputMode: 'numeric', min: 0, max: 60 })}
          {input('specialties', { placeholder: 'Anxiety, exam stress, grief' }, 'Separate with commas.')}
          {input('languages', { placeholder: 'English, Swahili' }, 'Separate with commas.')}
          <div className="space-y-1.5">
            <Label htmlFor="bio">{LABELS.bio}</Label>
            <textarea id="bio" value={form.bio} onChange={(e) => set('bio', e.target.value)} required rows={5} maxLength={2000}
              placeholder="Students see this when choosing a counsellor."
              className="w-full rounded-xl border-2 border-input bg-card px-4 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </fieldset>

        {!user && (
          <label className="flex cursor-pointer items-start gap-3 text-sm text-muted-foreground">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#8B4A3C]" />
            <span>I am 16 or older and I agree to the <Link href="/privacy" className="font-semibold text-primary underline">privacy policy</Link>.</span>
          </label>
        )}
        {error && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
        <Button type="submit" variant="cta" size="lg" className="w-full" disabled={sending}>
          {sending ? 'Sending…' : 'Send application'}
        </Button>
      </form>

      {!user && (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account? <Link href="/auth/login" className="font-semibold text-primary underline">Sign in</Link>, then open this page again.
        </p>
      )}
    </AuthShell>
  );
}
