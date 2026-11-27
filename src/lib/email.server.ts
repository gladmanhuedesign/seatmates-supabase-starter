// Notification emails go through Lovable's built-in app emails once the
// rowbird.app sender domain is set up. Until then this skips quietly, so
// email trouble never blocks the app.
export async function sendEmail(_to: string, _subject: string, _html: string): Promise<boolean> {
  console.warn("[email] App emails aren't set up yet; skipping email");
  return false;
}
