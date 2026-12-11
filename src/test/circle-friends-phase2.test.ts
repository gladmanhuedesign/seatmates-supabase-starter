import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { friendNavItems, navMode } from "@/lib/friend-nav";

const migration = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).find((s) => s.includes("FUNCTION public.friend_home()")) ?? "";
const PUBLIC_RPCS = ["friend_home()", "friend_offer(uuid)", "friend_claim(uuid)", "friend_pass(uuid)", "friend_notifications(timestamptz)", "friend_mark_read(uuid[])"];

describe("Circle Friends phase 2", () => {
  it("grants the friend RPCs to signed-in users only and keeps internals private", () => {
    for (const fn of PUBLIC_RPCS) {
      expect(migration).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon;`);
      expect(migration).toContain(`GRANT EXECUTE ON FUNCTION public.${fn} TO authenticated;`);
    }
    for (const fn of ["contact_invite_respond(uuid,text)", "friend_offer_items(uuid)", "friend_respond(uuid,text)"]) {
      expect(migration).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon, authenticated;`);
    }
  });

  it("builds offer payloads from allowed fields only", () => {
    const items = migration.slice(migration.indexOf("FUNCTION public.friend_offer_items"), migration.indexOf("FUNCTION public.friend_home"));
    const keys = [...items.matchAll(/'([a-z_]+)', /g)].map((m) => m[1]);
    for (const banned of ["email", "phone", "roster", "claims", "contacts", "ledger", "dues", "user_ids", "trade_posts", "preference"]) {
      expect(keys).not.toContain(banned);
    }
    expect(items).not.toMatch(/\b(c|p)\.(email|phone)\b/);
  });

  it("claims and passes through the same writer the claim link uses", () => {
    expect(migration).toContain("RETURN contact_invite_respond(inv, p_answer);");
    const link = readFileSync("src/lib/contact-claims.server.ts", "utf8");
    expect(link).toContain('db.rpc("contact_invite_respond"');
    expect(link).not.toMatch(/update\(answer === "claim"/);
  });

  it("gives friend-only users Home, Chat and Notifications, and leaves members alone", () => {
    expect(navMode({ hasGroups: false, isFriend: true })).toBe("friend");
    expect(navMode({ hasGroups: true, isFriend: true })).toBe("member");
    expect(navMode({ hasGroups: true, isFriend: false })).toBe("member");
    expect(navMode({ hasGroups: false, isFriend: false })).toBe("none");
    const items = friendNavItems(3);
    expect(items.map((i) => i.label)).toEqual(["Home", "Chat", "Notifications"]);
    expect(items.find((i) => i.key === "notifications")?.badge).toBe(3);
    for (const hidden of ["Games", "Trades", "Circles"]) expect(items.map((i) => i.label)).not.toContain(hidden);
  });

  it("member nav still lists Games, Trades and Circles", () => {
    const shell = readFileSync("src/components/app-shell.tsx", "utf8");
    for (const label of ['label: "Games"', 'label: "Trades"', 'label: "Circles"']) expect(shell).toContain(label);
  });

  // Every group-scoped server function must pass a membership check (requireRole and friends reject
  // anyone without group_roles rows with "You're not in this group"; see circle-friends.test.ts).
  it("every group server function checks group access", () => {
    const delegated = new Set(["getGroupActivity", "setLastGroup", "handoffStep", "createTrade", "getHome", "listTeams"]);
    const files = readdirSync("src/lib").filter((f) => f.endsWith(".functions.ts") && f !== "friends.functions.ts");
    const missing: string[] = [];
    let checked = 0;
    for (const f of files) {
      const parts = readFileSync(`src/lib/${f}`, "utf8").split(/\nexport const (\w+) = createServerFn/);
      for (let i = 1; i < parts.length; i += 2) {
        const name = parts[i] as string;
        const body = parts[i + 1] as string;
        if (!body.includes("groupId") || delegated.has(name)) continue;
        checked++;
        if (!/require\w*\(|canSee\w*\(|canAccess\w*\(|assert\w*\(/.test(body)) missing.push(`${f}:${name}`);
      }
    }
    expect(checked).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });
});
