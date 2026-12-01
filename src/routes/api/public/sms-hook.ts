import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { sendText } from "@/lib/sms.server";

// Supabase Auth "Send SMS" hook: Supabase posts each sign-in code here and we text it via Telnyx.
// Signed with Standard Webhooks; the secret looks like "v1,whsec_<base64>".

function b64ToBytes(b64: string) {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function verify(secret: string, id: string, ts: string, body: string, header: string) {
  const raw = secret.replace(/^v1,/, "").replace(/^whsec_/, "");
  const key = await crypto.subtle.importKey("raw", b64ToBytes(raw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  const expected = btoa(String.fromCharCode(...sig));
  return header.split(" ").some((part) => {
    const value = part.split(",")[1] ?? "";
    if (value.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < value.length; i++) diff |= value.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

const payload = z.object({
  user: z.object({ phone: z.string().min(5).max(20) }),
  sms: z.object({ otp: z.string().min(4).max(10) }),
});

export const Route = createFileRoute("/api/public/sms-hook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["SEND_SMS_HOOK_SECRET"];
        if (!secret) return Response.json({ error: { http_code: 500, message: "SMS hook not configured" } }, { status: 500 });
        const id = request.headers.get("webhook-id") ?? "";
        const ts = request.headers.get("webhook-timestamp") ?? "";
        const sig = request.headers.get("webhook-signature") ?? "";
        const body = await request.text();
        const age = Math.abs(Date.now() / 1000 - Number(ts));
        if (!id || !ts || !sig || !Number.isFinite(age) || age > 300 || !(await verify(secret, id, ts, body, sig))) {
          return new Response("Invalid signature", { status: 401 });
        }
        const parsed = payload.safeParse(JSON.parse(body));
        if (!parsed.success) return Response.json({ error: { http_code: 400, message: "Bad payload" } }, { status: 400 });
        const ok = await sendText(parsed.data.user.phone, `Your Rowbird code is ${parsed.data.sms.otp}`);
        if (!ok) return Response.json({ error: { http_code: 502, message: "Couldn't send the text" } }, { status: 502 });
        return Response.json({});
      },
    },
  },
});
