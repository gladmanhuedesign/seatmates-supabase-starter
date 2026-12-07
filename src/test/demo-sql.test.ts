import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const sql = readFileSync("supabase/migrations/20261207001222_a228788e-6a5f-4ebb-bde4-ba8d6272c912.sql", "utf8");
describe("database demo safety", () => {
  it("suppresses notification inserts and updates including SQL cron writers", () => {
    expect(sql).toMatch(/suppress_demo_notifications BEFORE INSERT OR UPDATE ON public.notifications/);
    expect(sql).toMatch(/groups WHERE id=NEW.group_id AND is_demo/);
    expect(sql).toMatch(/demo_users WHERE user_id=NEW.user_id/);
    expect(sql).toContain("THEN RETURN NULL;");
  });
  it("guards new memberships and blocks external contact invitations", () => {
    expect(sql).toMatch(/guard_demo_group_roles BEFORE INSERT OR UPDATE/);
    expect(sql).toMatch(/guard_demo_group_members BEFORE INSERT OR UPDATE/);
    expect(sql).toMatch(/guard_demo_group_invites BEFORE INSERT OR UPDATE/);
    expect(sql).toMatch(/guard_demo_circle_contacts BEFORE INSERT OR UPDATE/);
  });
  it("keeps fictional auth identities contactless and permanently banned", () => {
    expect(sql).toContain("NEW.banned_until IS DISTINCT FROM 'infinity'::timestamptz");
    expect(sql).toContain("coalesce(NEW.email,'')<>''");
    expect(sql).toContain("coalesce(NEW.phone,'')<>''");
    expect(sql).toContain("coalesce(NEW.encrypted_password,'')<>''");
  });
  it("does not grant browser access to the fictional identity registry", () => {
    expect(sql).toContain("GRANT ALL ON public.demo_users TO service_role");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).not.toMatch(/GRANT.*ON public.demo_users TO (?:authenticated|anon)/);
  });
});
