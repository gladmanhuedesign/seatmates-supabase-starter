// Sends notification emails through Resend (via the Lovable connector gateway).
// Returns false instead of throwing so email trouble never blocks the app.
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) {
    console.warn("[email] Resend is not connected; skipping email");
    return false;
  }
  const from = process.env["NOTIFY_FROM_EMAIL"] || "Rowbird <onboarding@resend.dev>";
  const res = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": resendKey },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!res.ok) {
    console.error(`[email] Resend failed [${res.status}]: ${await res.text()}`);
    return false;
  }
  return true;
}
