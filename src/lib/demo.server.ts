import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { demoAccessAllowed } from "./demo-rules";
import { EMULATION_HEADER } from "./emulation-state";

export async function isDemoGroup(groupId: string): Promise<boolean> {
  const { data, error } = await db.from("groups").select("is_demo").eq("id", groupId).maybeSingle();
  if (error || !data) throw new Error("Couldn't verify group delivery settings");
  return data.is_demo;
}

export async function notificationRecipients(ids: string[], groupId?: string | null): Promise<string[]> {
  if (groupId && await isDemoGroup(groupId)) return [];
  if (!ids.length) return [];
  const { data, error } = await db.from("demo_users").select("user_id").in("user_id", ids);
  if (error) throw new Error("Couldn't verify notification recipients");
  const fictional = new Set((data ?? []).map((row) => row.user_id));
  return ids.filter((id) => !fictional.has(id));
}

export async function canAccessDemoGroup(groupId: string, userId: string): Promise<boolean> {
  const { data: group, error } = await db.from("groups").select("is_demo, created_by").eq("id", groupId).maybeSingle();
  if (error || !group) return false;
  if (!group.is_demo || group.created_by === userId) return true;
  const { data: role, error: roleError } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (roleError) return false;
  if (role) return true;
  const { data: fictional, error: fictionalError } = await db.from("demo_users").select("user_id").eq("user_id", userId).eq("group_id", groupId).maybeSingle();
  if (fictionalError || !fictional || getRequestHeader(EMULATION_HEADER) !== userId) return false;
  // A target header alone is never authority: validate the actual bearer and its platform role.
  const authorization = getRequestHeader("authorization");
  if (!authorization?.startsWith("Bearer ")) return false;
  const { data: identity, error: identityError } = await db.auth.getUser(authorization.slice(7));
  if (identityError || !identity.user) return false;
  const { data: actorRole, error: actorError } = await db.from("user_roles").select("role").eq("user_id", identity.user.id).eq("role", "admin").maybeSingle();
  return demoAccessAllowed({ isDemo: true, ownerId: group.created_by, userId, siteAdmin: false, verifiedEmulation: !actorError && actorRole?.role === "admin" });
}
