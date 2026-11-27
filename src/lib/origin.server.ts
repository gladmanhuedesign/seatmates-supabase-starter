import { getRequest } from "@tanstack/react-start/server";

/** The app's public origin for links in texts. */
export function requestOrigin(): string | null {
  try {
    const req = getRequest();
    const fwdHost = req.headers.get("x-forwarded-host");
    if (fwdHost) return `${req.headers.get("x-forwarded-proto") ?? "https"}://${fwdHost}`;
    const origin = req.headers.get("origin");
    if (origin) return origin;
    return new URL(req.url).origin;
  } catch {
    return null;
  }
}
