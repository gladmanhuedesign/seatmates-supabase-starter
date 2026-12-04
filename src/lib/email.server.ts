import type { EmailContent } from "./email-templates.server";

// Notification emails go through Lovable's built-in app emails once the
// rowbird.app sender domain is set up. Until then this skips quietly, so
// email trouble never blocks the app. Callers pass both HTML and plain text.
export async function sendEmail(_to: string, _email: EmailContent): Promise<boolean> {
  console.warn("[email] App emails aren't set up yet; skipping email");
  return false;
}
