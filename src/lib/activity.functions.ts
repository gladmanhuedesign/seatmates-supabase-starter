import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireEmulationReadAuth } from "@/lib/emulation-auth";
import { groupActivity } from "./activity.server";

export const getGroupActivity = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(({ data, context }) => groupActivity(data.groupId, context.userId));
