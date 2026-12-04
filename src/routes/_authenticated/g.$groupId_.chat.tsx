import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { ChatPanel } from "@/components/chat-panel";
import { GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { Button } from "@/components/ui/button";
import { resolveMessageReport, setUserBlock } from "@/lib/chat.functions";
import { blockedQuery, groupChatQuery, groupQuery } from "@/lib/queries";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/chat")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Group chat — Rowbird" },
      { name: "description", content: "Talk with the members sharing your season tickets." },
      { property: "og:title", content: "Group chat — Rowbird" },
      { property: "og:description", content: "Talk with the members sharing your season tickets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(groupQuery(params.groupId)),
      context.queryClient.ensureQueryData(groupChatQuery(params.groupId)),
      context.queryClient.ensureQueryData(blockedQuery()),
    ]),
  component: GroupChatPage,
});

function GroupChatPage() {
  const { groupId } = Route.useParams();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(groupChatQuery(groupId));
  const { data: blocked } = useSuspenseQuery(blockedQuery());
  const qc = useQueryClient();
  const resolve = useServerFn(resolveMessageReport);
  const unblock = useServerFn(setUserBlock);

  async function resolveReport(reportId: string, resolved: boolean) {
    try {
      await resolve({ data: { reportId, resolved } });
      await qc.invalidateQueries({ queryKey: ["group-chat", groupId] });
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <AppShell heroSize="short" hero={<GroupHero group={group.group} isAdmin={group.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={group.isMember} isAdmin={group.isAdmin} title="Chat" />
      <ChatPanel
        thread={data.thread}
        groupId={groupId}
        queryKey={["group-chat", groupId]}
        title="Group chat"
      />

      {blocked.length > 0 && (
        <div className="mt-7">
          <Section title="Blocked private messages">
            <Card className="divide-y">
              {blocked.map((person) => (
                <div key={person.userId} className="flex items-center gap-3 p-3">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold">{person.name}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await unblock({ data: { userId: person.userId, block: false } });
                        await qc.invalidateQueries({ queryKey: ["blocked-users"] });
                      } catch (e) {
                        toast.error(errMsg(e));
                      }
                    }}
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </Card>
          </Section>
        </div>
      )}

      {data.isAdmin && (
        <div className="mt-7">
          <Section title="Message reports">
            {data.reports.length === 0 ? (
              <Empty>No reported messages.</Empty>
            ) : (
              <div className="space-y-2">
                {data.reports.map((report) => (
                  <Card key={report.id} className="p-3">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase tracking-wide text-accent">
                          {report.reason} · {report.status}
                        </p>
                        <p className="mt-1 text-sm font-semibold">{report.senderName}'s message</p>
                        <blockquote className="mt-1 break-words text-sm text-muted-foreground">
                          “{report.body}”
                        </blockquote>
                        {report.details && <p className="mt-2 text-sm">{report.details}</p>}
                        <p className="mt-2 text-xs text-muted-foreground">
                          Reported by {report.reporterName} ·{" "}
                          {new Date(report.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={report.status === "open" ? "Resolve report" : "Reopen report"}
                        onClick={() => resolveReport(report.id, report.status === "open")}
                      >
                        {report.status === "open" ? <Check /> : <RotateCcw />}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}
    </AppShell>
  );
}
