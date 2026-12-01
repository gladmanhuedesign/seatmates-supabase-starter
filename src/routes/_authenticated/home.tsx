import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { GroupGameSheet } from "@/components/group-game-sheet";
import { ArrowLeftRight, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { HomeGroupTile } from "@/components/home-group-tile";
import { HomeDrafts } from "@/components/home-drafts";
import { Button } from "@/components/ui/button";
import { groupQuery, homeQuery, meQuery } from "@/lib/queries";
import { formatMoneySafe as formatMoney, gameDate, gameTime } from "@/lib/format";
import { TeamBadge } from "@/components/team-badge";
import { badgeInk } from "@/lib/team-colors";

export const Route = createFileRoute("/_authenticated/home")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Home — Rowbird" },
      { name: "description", content: "Your games, offers and steps waiting on you." },
      { property: "og:title", content: "Home — Rowbird" },
      { property: "og:description", content: "Your games, offers and steps waiting on you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(homeQuery()), context.queryClient.ensureQueryData(meQuery())]),
  component: HomePage,
});

function HomePage() {
  const qc = useQueryClient();
  const warmGroup = (groupId: string) => void qc.prefetchQuery(groupQuery(groupId));
  const [openGame, setOpenGame] = useState<{ groupId: string; gameId: string } | null>(null);
  const { data } = useSuspenseQuery(homeQuery());
  const { data: me } = useSuspenseQuery(meQuery());
  const tasks = data.tasks.filter((t) => t.need);

  return (
    <AppShell
      asideFirst={false}
      aside={
      <Section
        title="Groups"
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/groups/new"><Plus /> New group</Link>
          </Button>
        }
      >
        {data.groups.length === 0 ? (
          <Empty>Create a group for your season tickets, or open an invite link someone sent you.</Empty>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {data.groups.map((g) => <HomeGroupTile key={g.id} group={g} />)}
          </div>
        )}
      </Section>
      }
    >
      <HomeDrafts drafts={data.drafts} />

      {(!me.first_name || !me.last_name) && (
        <Card className="mb-6 border-accent/40 p-4">
          <p className="font-semibold">Add your name and payment handles</p>
          <p className="text-sm text-muted-foreground">So people know who's offering, and buyers can pay you in one tap.</p>
          <Button asChild size="sm" className="mt-3"><Link to="/profile">Set up profile</Link></Button>
        </Card>
      )}

      {data.duesDue.length > 0 && (
        <Section title="Dues to pay">
          <div className="flex flex-col gap-2.5">
            {data.duesDue.map((d) => (
              <Link key={d.groupId} to="/g/$groupId" params={{ groupId: d.groupId }}>
                <Card className="flex items-center gap-3 border-accent/50 p-3">
                  <TriangleAlert className="size-5 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">You owe {formatMoney(d.owedCents)} in season dues</p>
                    <p className="truncate text-sm text-muted-foreground">{d.groupName} · an admin marks it paid once they get it</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {tasks.length > 0 && (
        <Section title="Waiting on you">
          <div className="flex flex-col gap-2.5">
            {tasks.map((t) => (
              <Link key={t.id} to="/offer/$offerId" params={{ offerId: t.offerId }}>
                <Card className="flex items-center gap-3 border-accent/50 p-3">
                  <TriangleAlert className="size-5 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{t.need}</p>
                    <p className="truncate text-sm text-muted-foreground">vs {t.opponent} · {gameDate(t.startsAt)}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {data.tradeTasks.length > 0 && (
        <Section title="Trades to review">
          <div className="flex flex-col gap-2.5">
            {data.tradeTasks.map((trade) => (
              <Link key={trade.id} to="/g/$groupId/trades/$tradeId" params={{ groupId: trade.groupId, tradeId: trade.id }}>
                <Card className="flex items-center gap-3 p-3">
                  <ArrowLeftRight className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1"><p className="font-semibold">{trade.proposer} proposed a trade</p><p className="truncate text-sm text-muted-foreground">{trade.groupName}</p></div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {data.offersToMe.length > 0 && (
      <Section title="Games offered to you">
        {(
          <div className="flex flex-col gap-2.5">
            {data.offersToMe.map((o) => (
              <Link key={o.id} to="/offer/$offerId" params={{ offerId: o.id }}>
                <Card className="flex items-center gap-3 p-3">
                  <DateStub iso={o.startsAt} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">vs {o.opponent}</p>
                    <p className="text-sm text-muted-foreground">
                      {o.seats} seat{o.seats > 1 ? "s" : ""} · {o.priceCents > 0 ? formatMoney(o.priceCents) : "Free"} · from {o.holder}
                    </p>
                  </div>
                  {o.claimed ? <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">You asked</span> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
                </Card>
              </Link>
            ))}
          </div>
        )}
      </Section>
      )}

      {!data.isFriendOnly && (
        <Section title="My next games" action={<Link to="/tickets" className="text-sm font-semibold text-primary">See all</Link>}>
          {data.myGames.length === 0 ? (
            <Empty>No games assigned to you yet.</Empty>
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.myGames.slice(0, 5).map((g) => (
                <Card
                  key={`${g.groupId}-${g.gameId}`}
                  className="flex flex-col gap-2 border-l-4 p-3 sm:flex-row sm:items-center sm:gap-3"
                  style={g.homeColors ? { borderLeftColor: g.homeColors.primary, backgroundImage: `linear-gradient(90deg, ${g.homeColors.primary}33, transparent 60%)` } : undefined}
                >
                  <button type="button" onPointerEnter={() => warmGroup(g.groupId)} onFocus={() => warmGroup(g.groupId)} onTouchStart={() => warmGroup(g.groupId)} onClick={() => setOpenGame({ groupId: g.groupId, gameId: g.gameId })} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
                    <TeamBadge leagueId={g.leagueId} colors={g.homeColors} size={28} className="shrink-0" />
                    <DateStub iso={g.startsAt} />
                    <div className="min-w-0 flex-1">
                      {g.homeName && (
                        <span
                          className="inline-block max-w-full truncate rounded-full px-2 py-0.5 text-xs font-bold"
                          style={g.homeColors ? { backgroundColor: g.homeColors.primary, color: badgeInk(g.homeColors), border: `1px solid ${g.homeColors.secondary}` } : undefined}
                        >
                          {g.homeName}
                        </span>
                      )}
                      <p className="truncate font-semibold">vs {g.opponent}</p>
                      <p className="truncate text-sm text-muted-foreground">{gameTime(g.startsAt)} · Seat{g.seats.length > 1 ? "s" : ""} {g.seats.join(", ")} · {g.groupName}</p>
                      {g.moved && <p className="text-xs font-bold text-accent">Game moved</p>}
                    </div>
                  </button>
                  <div className="flex shrink-0 gap-2 pl-[calc(28px+0.75rem)] sm:pl-0">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/g/$groupId/offer/$gameId" params={{ groupId: g.groupId, gameId: g.gameId }}>Offer it up</Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link to="/g/$groupId/trades/new" params={{ groupId: g.groupId }} search={{ game: g.gameId }}>
                        <ArrowLeftRight className="size-4" /> Trade it
                      </Link>
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Section>
      )}

      {data.myOffers.length > 0 && (
        <Section title="Your offers">
          <div className="flex flex-col gap-2.5">
            {data.myOffers.map((o) => (
              <Link key={o.id} to="/offer/$offerId" params={{ offerId: o.id }}>
                <Card className="flex items-center gap-3 p-3">
                  <DateStub iso={o.startsAt} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">vs {o.opponent}</p>
                    <p className="text-sm text-muted-foreground">
                      {o.status === "awarded" ? "Awarded — handoff in progress" : `${o.claims} want${o.claims === 1 ? "s" : ""} it`}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {openGame && <GroupGameSheet groupId={openGame.groupId} gameId={openGame.gameId} onClose={() => setOpenGame(null)} />}
    </AppShell>
  );
}
