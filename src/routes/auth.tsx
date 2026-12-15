import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { resolveSignupLink } from "@/lib/waitlist.functions";
import { getClaimSignup, linkMyContacts } from "@/lib/friends.functions";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app-shell";
import { CtaArrow } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { LegalAgreement } from "@/components/legal-links";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { redirect?: string; invite?: string; approved?: string; claim?: string } => ({
    ...(typeof s["redirect"] === "string" && s["redirect"].startsWith("/") && !s["redirect"].startsWith("//") ? { redirect: s["redirect"] } : {}),
    ...(typeof s["invite"] === "string" ? { invite: s["invite"] } : {}),
    ...(typeof s["approved"] === "string" ? { approved: s["approved"] } : {}),
    ...(typeof s["claim"] === "string" && /^[a-f0-9]{48}$/.test(s["claim"]) ? { claim: s["claim"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Sign in — Rowbird" },
      { name: "description", content: "Sign in to Rowbird." },
      { property: "og:title", content: "Sign in — Rowbird" },
      { property: "og:description", content: "Sign in to Rowbird." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function toE164(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return `+${digits}`;
}

function AuthPage() {
  const search = Route.useSearch();
  if (search.claim) return <ClaimSignIn token={search.claim} redirectTo={search.redirect ?? `/claim/${search.claim}`} />;
  return <StandardAuth />;
}

/**
 * Circle contacts sign in with a one-time code to the exact email or phone the member saved
 * (locked here; the database also checks the claim token and address on sign-up).
 */
function ClaimSignIn({ token, redirectTo }: { token: string; redirectTo: string }) {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<{ kind: "email" | "phone"; value: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const contact = useQuery({ queryKey: ["claim-signup", token], queryFn: () => getClaimSignup({ data: { token } }), retry: false });
  const c = contact.data;
  const target = c ? (c.email ? { kind: "email" as const, value: c.email } : c.phone ? { kind: "phone" as const, value: toE164(c.phone) } : null) : null;

  async function send() {
    if (!target || !c) return;
    setBusy(true);
    const data = { claim_token: token, first_name: c.firstName, last_name: c.lastName };
    const { error } = target.kind === "email"
      ? await supabase.auth.signInWithOtp({ email: target.value, options: { shouldCreateUser: true, data, emailRedirectTo: window.location.origin + redirectTo } })
      : await supabase.auth.signInWithOtp({ phone: target.value, options: { data } });
    setBusy(false);
    if (error) { toast.error(/waitlist|database error/i.test(error.message) ? "This link can't be used to sign in anymore." : error.message); return; }
    setSentTo(target);
  }

  async function verify(t: string) {
    if (!sentTo) return;
    setBusy(true);
    const { error } = sentTo.kind === "email"
      ? await supabase.auth.verifyOtp({ email: sentTo.value, token: t, type: "email" })
      : await supabase.auth.verifyOtp({ phone: sentTo.value, token: t, type: "sms" });
    setBusy(false);
    if (error) { setCode(""); toast.error("That code didn't work. Check it and try again."); return; }
    await linkMyContacts().catch(() => null);
    router.history.replace(redirectTo);
  }

  return (
    <div className="marketing flex min-h-screen flex-col items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm space-y-4">
        <Link to="/" aria-label="Rowbird home" className="mb-4 inline-block"><Logo /></Link>
        {contact.isPending ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : !target ? (
          <>
            <h1 className="font-display text-4xl font-extrabold leading-none">This link isn't valid</h1>
            <p className="text-muted-foreground">Ask the friend who sent it for a new one.</p>
          </>
        ) : !sentTo ? (
          <>
            <h1 className="font-display text-4xl font-extrabold leading-none">Keep track of your games</h1>
            <p className="text-muted-foreground">We'll send a one-time code to the {target.kind === "email" ? "email" : "number"} your friend saved. No password needed.</p>
            <div className="space-y-1.5">
              <Label htmlFor="claim-address">{target.kind === "email" ? "Email" : "Phone number"}</Label>
              <Input id="claim-address" readOnly value={target.kind === "email" ? target.value : c?.phone ?? ""} className="h-12 text-lg opacity-70" />
            </div>
            <Button className="h-12 w-full text-base" disabled={busy} onClick={send}>{busy ? "Sending…" : "Send me a code"}</Button>
            <LegalAgreement />
            {target.kind === "phone" && <p className="text-xs text-muted-foreground">By continuing you agree to get texts from Rowbird about sign-in and games offered to you. Reply STOP to opt out.</p>}
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl font-extrabold leading-none">Enter your code</h1>
            <p className="text-muted-foreground">Sent to {sentTo.kind === "email" ? sentTo.value : c?.phone}.{sentTo.kind === "email" ? " You can also tap the link in that email." : ""}</p>
            <InputOTP maxLength={6} value={code} onChange={(v) => { setCode(v); if (v.length === 6) verify(v); }} aria-label="Verification code">
              <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="h-12 w-12 text-lg" />)}</InputOTPGroup>
            </InputOTP>
            <Button variant="outline" disabled={busy} onClick={send}>Resend</Button>
          </>
        )}
      </div>
    </div>
  );
}

function StandardAuth() {
  const search = Route.useSearch();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [emailMode, setEmailMode] = useState<"signin" | "signup">(search.invite || search.approved ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const [notApproved, setNotApproved] = useState(false);
  const linkKind = search.invite ? "invite" : search.approved ? "approved" : null;
  const linkId = search.invite ?? search.approved ?? "";
  const link = useQuery({
    queryKey: ["signup-link", linkKind, linkId],
    enabled: !!linkKind,
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(linkId)) { setEmailMode("signin"); return null; }
      const r = await resolveSignupLink({ data: { kind: linkKind as "invite" | "approved", id: linkId } });
      if (!r) { setEmailMode("signin"); toast.error("That sign-up link isn't valid anymore. Sign in, or join the waitlist."); }
      if (r) { setEmail(r.email); setFirstName((v) => v || r.firstName); setLastName((v) => v || r.lastName); }
      return r;
    },
  });
  const canSignUp = !!link.data;

  async function emailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) { toast.error("Enter your email"); return; }
    if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (emailMode === "signup" && (!firstName.trim() || !lastName.trim())) { toast.error("Add your first and last name"); return; }
    setBusy(true);
    if (emailMode === "signup") {
      if (!link.data || email.trim().toLowerCase() !== link.data.email) { setBusy(false); setNotApproved(true); return; }
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + (search.redirect ?? "/home"), data: { first_name: firstName.trim().slice(0, 40), last_name: lastName.trim().slice(0, 40) } } });
      setBusy(false);
      if (error) {
        if (/waitlist|database error/i.test(error.message)) { setNotApproved(true); return; }
        toast.error(error.message); return;
      }
      if (!data.session) { setCheckEmail(true); return; }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) { toast.error(error.message === "Email not confirmed" ? "Confirm your email first — check your inbox." : "Wrong email or password."); return; }
    }
    router.history.replace(search.redirect ?? "/home");
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    const e164 = toE164(phone);
    if (e164.length < 11) { toast.error("Enter a full phone number"); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setSentTo(e164);
  }

  async function verify(token: string) {
    if (!sentTo) return;
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone: sentTo, token, type: "sms" });
    setBusy(false);
    if (error) {
      setCode("");
      { toast.error("That code didn't work. Check it and try again."); return; }
    }
    router.history.replace(search.redirect ?? "/home");
  }

  return (
    <div className="marketing flex min-h-screen flex-col items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="Rowbird home" className="mb-5 inline-block">
          <Logo />
        </Link>
        <div aria-hidden className="stitch mb-6 max-w-32" />
        <div className="mb-6 grid grid-cols-2 rounded-lg border p-1 text-sm" role="tablist">
          {(["email", "phone"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => setMethod(m)} className={`rounded-md py-2 font-medium ${method === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {m === "email" ? "Email" : "Phone"}
            </button>
          ))}
        </div>
        {method === "email" ? (
          notApproved ? (
            <div className="space-y-4">
              <h1 className="font-display text-4xl font-extrabold leading-none">Not on the list yet</h1>
              <p className="text-muted-foreground">Rowbird is opening a few groups at a time. {email} hasn't been approved or invited to a group yet.</p>
              <Button asChild className="h-12 w-full text-base"><Link to="/waitlist">Join the waitlist</Link></Button>
              <Button variant="ghost" className="w-full" onClick={() => setNotApproved(false)}>Try a different email</Button>
            </div>
          ) : checkEmail ? (
            <div className="space-y-4">
              <h1 className="font-display text-4xl font-extrabold leading-none">Check your email</h1>
              <p className="text-muted-foreground">We sent a confirmation link to {email}. Tap it to finish signing up.</p>
              <Button variant="ghost" onClick={() => { setCheckEmail(false); setEmailMode("signin"); }}>Back to sign in</Button>
            </div>
          ) : (
            <form onSubmit={emailSubmit} className="space-y-4">
              <h1 className="font-display text-4xl font-extrabold leading-none">{emailMode === "signin" ? "Welcome back" : "Create your account"}</h1>
              {emailMode === "signup" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="first-name">First name</Label>
                    <Input id="first-name" autoComplete="given-name" maxLength={40} value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-12 text-lg" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="last-name">Last name</Label>
                    <Input id="last-name" autoComplete="family-name" maxLength={40} value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-12 text-lg" />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" value={email} readOnly={emailMode === "signup"} onChange={(e) => setEmail(e.target.value)} className="h-12 text-lg read-only:opacity-70" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" autoComplete={emailMode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 text-lg" />
              </div>
              <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
                {busy ? "One sec…" : <>{emailMode === "signin" ? "Sign in" : "Sign up"} <CtaArrow /></>}
              </Button>
              <LegalAgreement />
              {canSignUp ? (
                <Button type="button" variant="link" className="w-full" onClick={() => setEmailMode(emailMode === "signin" ? "signup" : "signin")}>
                  {emailMode === "signin" ? "New here? Finish creating your account" : "Already have an account? Sign in"}
                </Button>
              ) : (
                <p className="text-center text-sm text-muted-foreground">Not a member yet? <Link to="/waitlist" className="team-link font-medium">Join the waitlist</Link></p>
              )}
            </form>
          )
        ) : !sentTo ? (
          <form onSubmit={sendCode} className="space-y-4">
            <h1 className="font-display text-4xl font-extrabold leading-none">What's your number?</h1>
            <p className="text-muted-foreground">We'll text you a code. No password needed. Your number stays hidden from everyone else.</p>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 123-4567" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 text-lg" />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
              {busy ? "Sending…" : <>Text me a code <CtaArrow /></>}
            </Button>
            <LegalAgreement />
            <p className="text-xs text-muted-foreground">By continuing you agree to get texts from Rowbird about sign-in and games offered to you. Reply STOP to opt out.</p>
          </form>
        ) : (
          <div className="space-y-4">
            <h1 className="font-display text-4xl font-extrabold leading-none">Enter your code</h1>
            <p className="text-muted-foreground">Sent to {sentTo}.</p>
            <InputOTP
              maxLength={6}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (v.length === 6) verify(v);
              }}
              aria-label="Verification code"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} className="h-12 w-12 text-lg" />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => { setSentTo(null); setCode(""); }}>Use a different number</Button>
              <Button variant="outline" disabled={busy} onClick={() => supabase.auth.signInWithOtp({ phone: sentTo }).then(({ error }) => error ? toast.error(error.message) : toast.success("New code sent"))}>Resend</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
