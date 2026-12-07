import { beforeEach, describe, expect, it, vi } from "vitest";
import { splitDues } from "@/lib/rules";
import { demoAccessAllowed } from "@/lib/demo-rules";

const state = vi.hoisted(() => ({ demo: true, fail: false, header: "fictional" as string | undefined, bearer: "Bearer test-session" as string | undefined, actorAdmin: false, actorValid: true }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: (key: string) => key === "authorization" ? state.bearer : state.header }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    const filters: Record<string, unknown> = {};
    const result = () => {
      if (state.fail) return { data: null, error: new Error("offline") };
      if (table === "groups") return { data: { is_demo: state.demo, created_by: "owner" }, error: null };
      if (table === "user_roles") return { data: filters["user_id"] === "platform-admin" || (filters["user_id"] === "actor" && state.actorAdmin) ? { role: "admin" } : null, error: null };
      if (table === "demo_users") return { data: filters["ids"] ? (filters["ids"] as string[]).filter((id) => id === "fictional").map((user_id) => ({ user_id })) : filters["user_id"] === "fictional" ? { user_id: "fictional" } : null, error: null };
      return { data: null, error: null };
    };
    const chain = { select: () => chain, eq: (key: string, value: unknown) => { filters[key] = value; return chain; }, in: (_key: string, ids: string[]) => { filters["ids"] = ids; return chain; }, maybeSingle: async () => result(), then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve) };
    return chain;
  },
  auth: { getUser: async () => ({ data: { user: state.actorValid ? { id: "actor" } : null }, error: state.actorValid ? null : new Error("invalid bearer") }) },
} }));
import { canAccessDemoGroup, notificationRecipients } from "@/lib/demo.server";

beforeEach(() => { state.demo = true; state.fail = false; state.header = "fictional"; state.bearer = "Bearer test-session"; state.actorAdmin = false; state.actorValid = true; });
describe("Corktown Nine rules", () => {
  it("splits the $8,400 two-seat cost into six $1,400 shares", () => {
    expect(splitDues(840000, [1, 1, 1, 1, 1, 1])).toEqual([140000, 140000, 140000, 140000, 140000, 140000]);
  });
  it("admits the owner and platform admins but not other real accounts", async () => {
    expect(await canAccessDemoGroup("demo", "owner")).toBe(true);
    expect(await canAccessDemoGroup("demo", "platform-admin")).toBe(true);
    expect(await canAccessDemoGroup("demo", "other-member")).toBe(false);
  });
  it("rejects a forged emulation target without an admin bearer", async () => {
    expect(await canAccessDemoGroup("demo", "fictional")).toBe(false);
  });
  it("allows fictional member views only through verified platform-admin emulation", async () => {
    state.actorAdmin = true;
    expect(await canAccessDemoGroup("demo", "fictional")).toBe(true);
    state.actorValid = false;
    expect(await canAccessDemoGroup("demo", "fictional")).toBe(false);
  });
  it("suppresses every demo recipient, including the real owner", async () => {
    expect(await notificationRecipients(["owner", "fictional"], "demo")).toEqual([]);
  });
  it("never delivers to fictional identities even outside their demo group", async () => {
    state.demo = false;
    expect(await notificationRecipients(["owner", "fictional"], "real-group")).toEqual(["owner"]);
  });
  it("fails closed when delivery settings cannot be checked", async () => {
    state.fail = true;
    await expect(notificationRecipients(["owner"], "demo")).rejects.toThrow();
    expect(await canAccessDemoGroup("demo", "other-member")).toBe(false);
  });
  it("does not change ordinary group authorization", () => {
    expect(demoAccessAllowed({ isDemo: false, ownerId: "owner", userId: "member", siteAdmin: false, verifiedEmulation: false })).toBe(true);
  });
});
