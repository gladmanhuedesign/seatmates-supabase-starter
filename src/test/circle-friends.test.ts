import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { contactForViewer } from "@/lib/circle-view";

const state = vi.hoisted(() => ({ roles: [] as { role: string }[], invite: null as unknown, updates: [] as unknown[] }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: async (fn: string, args: { p_answer: string }) => {
    state.updates.push({ fn, ...(args.p_answer === "claim" ? { claimed_at: "now" } : { passed_at: "now" }) });
    return { data: { answer: args.p_answer === "claim" ? "claimed" : "passed", newly: true, notification_id: null }, error: null };
  },
  from: (table: string) => {
    const chain: Record<string, unknown> = {};
    const result = () => {
      if (table === "group_roles") return { data: state.roles, error: null };
      if (table === "offer_contact_invites") return { data: state.invite, error: null };
      if (table === "profiles") return { data: { first_name: "Dan", display_name: "Dan C" }, error: null };
      return { data: null, error: null };
    };
    Object.assign(chain, {
      select: () => chain, eq: () => chain, in: () => chain,
      update: (v: unknown) => { state.updates.push(v); return chain; },
      maybeSingle: async () => result(),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve),
    });
    return chain;
  },
} }));
vi.mock("@/lib/demo.server", () => ({ isDemoGroup: async () => false, canAccessDemoGroup: async () => true }));
vi.mock("@/lib/notifications.server", () => ({ notify: vi.fn(async () => {}), emailNotificationCopy: vi.fn(async () => {}) }));
vi.mock("@/lib/chat-writer.server", () => ({ postSystemMessage: vi.fn(async () => {}) }));

import { requireRole } from "@/lib/access.server";
import { respondToContactClaim } from "@/lib/contact-claims.server";

const migration = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).find((s) => s.includes("FUNCTION public.friend_link_contacts()")) ?? "";

beforeEach(() => { state.roles = []; state.updates = []; state.invite = null; });

describe("Circle Friends phase 1", () => {
  it("treats a linked Friend with no group_roles rows as not in the group", async () => {
    await expect(requireRole("group-1", "friend-1")).rejects.toThrow("You're not in this group");
  });

  it("shows the Has Rowbird flag only to the contact's owner", () => {
    const row = { id: "c1", owner_user_id: "owner", first_name: "Sam", last_name: "T", email: "s@x.test", phone: null, user_id: "friend" };
    expect(contactForViewer(row, "owner", "Dan").hasRowbird).toBe(true);
    const other = contactForViewer(row, "someone-else", "Dan");
    expect(other.hasRowbird).toBe(false);
    expect(other.email).toBeNull();
    expect(contactForViewer({ ...row, user_id: null }, "owner", "Dan").hasRowbird).toBe(false);
  });

  it("still lets a contact without an account claim or pass by link", async () => {
    const base = { id: "i1", offer_id: "o1", viewed_at: null, claimed_at: null, passed_at: null,
      circle_contacts: { first_name: "Sam", last_name: "T", email: "s@x.test", phone: null },
      offers: { id: "o1", group_id: "g1", holder_id: "h1", status: "open", seats: ["1"], price_cents: 0, note: "", team_games: { starts_at: "2099-01-01T00:00:00Z", opponent_name: "Bruins", teams: { name: "Red Wings" } } } };
    state.invite = base;
    await expect(respondToContactClaim("t", "claim")).resolves.toEqual({ ok: true });
    expect(state.updates[0]).toHaveProperty("claimed_at");
    state.updates = [];
    await respondToContactClaim("t", "pass");
    expect(state.updates[0]).toHaveProperty("passed_at");
  });

  it("gates sign-up by claim token or contact match, and only lets signed-in users link", () => {
    expect(migration).toContain("public.signup_gate(NEW.email, NEW.phone, NEW.raw_user_meta_data->>'claim_token')");
    expect(migration).toMatch(/i\.passed_at IS NULL AND c\.user_id IS NULL AND o\.status IN\('open','awarded'\) AND g\.starts_at>now\(\)/);
    expect(migration).toContain("u.email_confirmed_at IS NOT NULL");
    expect(migration).toContain("u.phone_confirmed_at IS NOT NULL");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.friend_link_contacts() FROM PUBLIC, anon;");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.friend_link_contacts() TO authenticated;");
    expect(migration).not.toMatch(/INSERT INTO (public\.)?group_roles/i);
  });
});
