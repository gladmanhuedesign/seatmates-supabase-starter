import { queryOptions } from "@tanstack/react-query";
import { listAdminTeamColors } from "./team-color-admin.functions";

export const adminTeamColorsQuery = queryOptions({
  queryKey: ["admin-team-colors"],
  queryFn: () => listAdminTeamColors(),
});