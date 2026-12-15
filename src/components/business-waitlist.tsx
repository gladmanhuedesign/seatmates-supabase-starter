import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Button } from './ui/button';
import { businessLeadSchema, PEOPLE_COUNTS, AUDIENCES, type BusinessLeadInput } from '@/lib/business-leads';
import { submitBusinessLead } from '@/lib/business.functions';
const inputClass = 'mt-2 w-full rounded-lg border border-input bg-background px-3 py-3 text-base focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
export function BusinessWaitlist() {
  const submit = useServerFn(submitBusinessLead);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  useEffect(() => { if (!cooldown) return; const t = setTimeout(() => setCooldown(false), 60_000); return () => clearTimeout(t); }, [cooldown]);
  const mutation = useMutation({ mutationFn: (data: BusinessLeadInput) => submit({ data }), onSuccess: () => setCooldown(true) });
  return <section id="waitlist" className="scroll-mt-28 rounded-3xl border border-primary/25 bg-card p-6 sm:p-10">
    <p className="font-mono text-xs uppercase tracking-widest text-brand-pop">Your next season starts here</p>
    <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Get early access</h2>
    <p className="mt-3 max-w-xl leading-7 text-muted-foreground">Tell us about your tickets and we'll be in touch as we open Rowbird for Business.</p>
    {mutation.isSuccess ? <p role="status" className="mt-8 rounded-xl bg-success/10 p-6 font-semibold">Thanks! We'll be in touch about early access.</p> : <form className="mt-8 grid gap-5 sm:grid-cols-2" onSubmit={e => {
      e.preventDefault(); setError(''); if (cooldown || mutation.isPending) return;
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const parsed = businessLeadSchema.safeParse(values);
      if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your details'); return; }
      mutation.mutate(parsed.data);
    }}>
      {([{ name: 'name', title: 'Name', max: 100, auto: 'name', required: true }, { name: 'email', title: 'Work email', max: 200, auto: 'email', required: true }, { name: 'company', title: 'Company', max: 150, auto: 'organization', required: true }, { name: 'role', title: 'Your role (optional)', max: 100, auto: 'organization-title', required: false }] as const).map(f => <label key={f.name} className="text-sm font-medium">{f.title}<input name={f.name} type={f.name === 'email' ? 'email' : 'text'} required={f.required} maxLength={f.max} autoComplete={f.auto} className={inputClass} /></label>)}
      <label className="text-sm font-medium sm:col-span-2">Teams and seats<textarea name="teams_seats" required maxLength={1000} rows={3} placeholder="e.g. 4 seats for baseball, 2 for hockey" className={inputClass} /></label>
      <label htmlFor="business-people" className="text-sm font-medium sm:col-span-2">Number of people who'll use them<select id="business-people" aria-label="Number of people who'll use them" name="people_count" required defaultValue="" className={inputClass}><option value="" disabled>Select a range</option>{PEOPLE_COUNTS.map(n => <option key={n}>{n}</option>)}</select></label>
      <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">Who the tickets are mainly for</legend><div className="mt-3 flex flex-wrap gap-3">{AUDIENCES.map(a => <label key={a} className="flex items-center gap-2 rounded-lg border bg-background px-4 py-3 text-sm"><input type="radio" name="audience" value={a} required className="accent-primary" />{a}</label>)}</div></fieldset>
      <label className="text-sm font-medium sm:col-span-2">Anything else (optional)<textarea name="notes" maxLength={2000} rows={3} className={inputClass} /></label>
      <div hidden aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" maxLength={200} /></label></div>
      <p className="text-xs leading-6 text-muted-foreground sm:col-span-2">By submitting, you agree to be contacted about business early access. See our <Link to="/privacy" className="underline hover:text-foreground">privacy policy</Link>.</p>
      {(error || mutation.isError) && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error || 'Couldn’t save your request. Please try again.'}</p>}
      <Button size="lg" type="submit" disabled={!ready || mutation.isPending || cooldown} className="h-auto min-h-12 whitespace-normal sm:col-span-2">{mutation.isPending ? 'Joining…' : 'Join the business waitlist'}<ArrowRight /></Button>
    </form>}
  </section>;
}
