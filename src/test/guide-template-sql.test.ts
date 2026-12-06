import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migrations = readdirSync("supabase/migrations")
  .filter((file) => file.endsWith(".sql"))
  .map((file) => readFileSync(`supabase/migrations/${file}`, "utf8"))
  .join("\n");

describe("template request database rules", () => {
  it("enforces the one-per-address rolling 24-hour limit with a transaction lock", () => {
    expect(migrations).toContain("pg_advisory_xact_lock(hashtextextended(normalized_email, 0))");
    expect(migrations).toContain("created_at > now() - interval '24 hours'");
  });

  it("keeps template requests unavailable to browser roles", () => {
    expect(migrations).toContain('CREATE POLICY "No client access to template requests"');
    expect(migrations).toContain("TO anon, authenticated");
    expect(migrations).toContain("REVOKE ALL ON FUNCTION public.request_guide_template(text, text, boolean, text) FROM public, anon, authenticated");
  });
});
