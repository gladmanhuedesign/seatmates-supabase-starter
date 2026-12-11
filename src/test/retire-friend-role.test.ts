import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = (p: string) => readFileSync(p, "utf8");
const migration = readdirSync("supabase/migrations").map((f) => src(`supabase/migrations/${f}`)).find((s) => s.includes("FUNCTION public.retire_friend_roles")) ?? "";
const groups = src("src/lib/groups.functions.ts");
const setup = src("src/routes/_authenticated/g.$groupId_.setup.tsx");

describe("retired friend role", () => {
  it("friend codes no longer join anyone; member codes still do", () => {
    const join = groups.slice(groups.indexOf("export const joinGroup"), groups.indexOf("export const getAwayGames"));
    expect(join).toContain("if (g.member_code !== data.code) throw new Error(RETIRED_FRIEND_LINK);");
    expect(join).toContain('const role: Role = "member";');
    expect(join).not.toContain('"friend"');
    expect(groups).toContain("This link isn't used anymore. Ask someone in the group to add you to their circle.");
    expect(src("src/routes/join.$code.tsx")).toContain("invite.data.retired");
  });

  it("new groups get no friend code", () => {
    expect(groups).not.toContain("friend_code: code()");
    expect(src("src/lib/nav.functions.ts")).not.toContain("friend_code: code()");
    expect(migration).toContain("ALTER COLUMN friend_code DROP NOT NULL");
  });

  it("Setup shows no friend link and role pickers don't offer friend", () => {
    expect(setup).not.toContain("Friends (get offers)");
    expect(setup).toContain('const ROLES = ["owner", "admin", "member"] as const;');
    expect(groups).toContain('roles: z.array(z.enum(["owner", "admin", "member"])).min(1)');
  });

  it("migration converts friend-only users to the owner's linked contacts, idempotently", () => {
    expect(migration).toContain("INSERT INTO circle_contacts");
    expect(migration).toContain("r.user_id");
    expect(migration).toContain("NOT EXISTS (SELECT 1 FROM circle_contacts c");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.retire_friend_roles() FROM public, anon, authenticated;");
    expect(src("src/test/retire-friend-role.sql")).toContain("not idempotent");
  });

  it("claim page shows the group name and offering member", () => {
    const claim = src("src/routes/claim.$token.tsx");
    expect(claim).toContain("From {data.groupName}");
    expect(claim).toContain("Offered by");
    expect(src("src/lib/contact-claims.server.ts")).toContain("holderFullName");
  });
});
