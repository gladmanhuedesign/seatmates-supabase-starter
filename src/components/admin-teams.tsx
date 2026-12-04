import { useQuery } from "@tanstack/react-query";
import { adminTeamColorsQuery } from "@/lib/team-color-admin-query";
import { AdminStadiumPhotos } from "@/components/admin-stadium-photos";
import { Button } from "@/components/ui/button";

export function AdminTeams() {
  const query = useQuery(adminTeamColorsQuery);
  return <>
    {query.isPending && <p role="status" className="mt-6 text-muted-foreground">Loading team colors…</p>}
    {query.isError && <div className="mt-6 flex items-center gap-3"><p className="text-muted-foreground">Couldn't load team colors.</p><Button variant="outline" onClick={() => void query.refetch()}>Try again</Button></div>}
    <AdminStadiumPhotos teamColors={query.data ?? []} />
  </>;
}