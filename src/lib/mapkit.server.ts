/** Signs a short-lived MapKit JS token (ES256 JWT) from the Apple key stored in secrets. */
function b64url(bytes: Uint8Array | string) {
  const bin = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(bin).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export async function signMapkitToken() {
  const teamId = process.env["APPLE_MAPKIT_TEAM_ID"];
  const keyId = process.env["APPLE_MAPKIT_KEY_ID"];
  const pem = process.env["APPLE_MAPKIT_PRIVATE_KEY"];
  if (!teamId || !keyId || !pem) throw new Error("Stadium views aren't set up yet");
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iss: teamId, iat: now, exp: now + 30 * 60 }));
  const input = `${header}.${payload}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(input)));
  return `${input}.${b64url(sig)}`;
}
