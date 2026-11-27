// Sends text messages through Telnyx. Returns false (and logs) instead of throwing,
// so a texting problem never blocks the app's own flow.
export async function sendText(to: string, text: string): Promise<boolean> {
  const key = process.env["TELNYX_API_KEY"];
  const from = process.env["TELNYX_FROM_NUMBER"];
  if (!key || !from) {
    console.warn("[sms] Telnyx is not configured; skipping text");
    return false;
  }
  const res = await fetch("https://api.telnyx.com/v2/messages", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: to.startsWith("+") ? to : `+${to}`, text }),
  });
  if (!res.ok) {
    console.error(`[sms] Telnyx failed [${res.status}]: ${await res.text()}`);
    return false;
  }
  return true;
}
