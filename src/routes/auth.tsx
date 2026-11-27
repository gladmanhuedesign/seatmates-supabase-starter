import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } =>
    typeof s["redirect"] === "string" && s["redirect"].startsWith("/") && !s["redirect"].startsWith("//") ? { redirect: s["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Seatmates" },
      { name: "description", content: "Sign in to Seatmates with your phone number." },
      { property: "og:title", content: "Sign in — Seatmates" },
      { property: "og:description", content: "Sign in to Seatmates with your phone number." },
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
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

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
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <Logo className="mb-8" />
        {!sentTo ? (
          <form onSubmit={sendCode} className="space-y-4">
            <h1 className="font-display text-4xl font-extrabold leading-none">What's your number?</h1>
            <p className="text-muted-foreground">We'll text you a code. No password needed. Your number stays hidden from everyone else.</p>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 123-4567" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 text-lg" />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
              {busy ? "Sending…" : "Text me a code"}
            </Button>
            <p className="text-xs text-muted-foreground">By continuing you agree to get texts from Seatmates about sign-in and games offered to you. Reply STOP to opt out.</p>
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
