import { FriendOffersLink } from "@/components/friend-offers-link";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { GroupGameSheet } from "@/components/group-game-sheet";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { HomeGroupTile } from "@/components/home-group-tile";
import { HomeDrafts } from "@/components/home-drafts";
import { HomePreferences } from "@/components/home-preferences";
import { Button } from "@/components/ui/button";
import { groupQuery, homeQuery, meQuery } from "@/lib/queries";
import { formatMoneySafe as formatMoney, gameDate, gameTime } from "@/lib/format";
import { TeamBadge } from "@/components/team-badge";
import { TeamNamePill } from "@/components/team-name-pill";
import { GameStatusPill } from "@/components/game-status-pill";
import { OfferOrTradeSheet, offerOrTradeLabel } from "@/components/offer-or-trade-sheet";

/**
 * Next games, offers, trades and steps waiting on you. With `groupId` it covers one group
 * (the group's Home); without it, every group (All groups).
 */
export function HomeFeed({ groupId, aside, hero, lead }: { groupId?: string; aside?: ReactNode; hero?: ReactNode; lead?: ReactNode }) {
  const qc = useQueryClient();
  const warmGroup = (groupId: string) => void qc.prefetchQuery(groupQuery(groupId));
  const [openGame, setOpenGame] = useState<{ groupId: string; gameId: string } | null>(null);
  const [actionGame, setActionGame] = useState<{ groupId: string; game: { id: string; startsAt: string; opponent: string } } | null>(null);
  const { data: all } = useSuspenseQuery(homeQuery());
  const { data: me } = useSuspenseQuery(meQuery());
  const inScope = (id: string) => !groupId || id === groupId;
  const data = {
    ...all,
    drafts: all.drafts.filter((d) => inScope(d.groupId)),
    duesDue: groupId ? [] : all.duesDue,
    tasks: all.tasks.filter((t) => inScope(t.groupId)),
    tradeTasks: all.tradeTasks.filter((t) => inScope(t.groupId)),
    offersToMe: all.offersToMe.filter((o) => inScope(o.groupId)),
    myGames: all.myGames.filter((g) => inScope(g.groupId)),
    myOffers: all.myOffers.filter((o) => inScope(o.groupId)),
    isFriendOnly: groupId ? !all.groups.find((g) => g.id === groupId)?.roles.some((r) => r !== "friend") : all.isFriendOnly,
  };
  const tasks = data.tasks.filter((t) => t.need);
  const teamOf = new Map(all.groups.map((g) => [g.id, g.team]));
  const matchup = (gid: string, opponent: string) => `${teamOf.get(gid) ? `${teamOf.get(gid)} ` : ""}vs ${opponent}`;

  return (
    <AppShell
      asideFirst={!!groupId}
      groupId={groupId ?? null}
      {...(hero ? { hero } : {})}
      {...(lead ? { lead } : {})}
      {...(groupId ? {} : { title: "All groups" })}
      aside={aside ?? (
      <Section
        title="Groups"
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/groups/new"><Plus /> New group</Link>
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {data.groups.map((g) => <HomeGroupTile key={g.id} group={g} />)}
        </div>
      </Section>
      )}
    >
      <HomeDrafts drafts={data.drafts} />
      <FriendOffersLink />

      {all.groups.filter((g) => inScope(g.id) && g.roles.some((r) => r !== "friend")).map((g) => (
        <HomePreferences key={g.id} groupId={g.id} showGroupName={!groupId} />
      ))}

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
                    <p className="truncate text-sm text-muted-foreground">{matchup(t.groupId, t.opponent)} · {gameDate(t.startsAt)}</p>
                    {t.seatLine && <p className="truncate text-xs text-muted-foreground">Seats being transferred: {t.seatLine}</p>}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {data.tradeTasks.length > 0 && (
        <Section title="Open trades">
          <div className="flex flex-col gap-2.5">
            {data.tradeTasks.map((trade) => {
              const gameList = (games: typeof trade.giving) => games
                .map((game) => `${matchup(trade.groupId, game.opponent)} · ${gameDate(game.startsAt)}`)
                .join("; ");
              return (
                <Link key={trade.id} to="/g/$groupId/trades/$tradeId" params={{ groupId: trade.groupId, tradeId: trade.id }}>
                  <Card className={`flex cursor-pointer items-center gap-3 border-l-4 p-3 transition-colors hover:bg-secondary/60 ${trade.incoming ? "border-l-accent" : "border-l-muted-foreground/40"}`}>
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${trade.incoming ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>
                      {trade.incoming ? <ArrowDownLeft className="size-5" /> : <ArrowUpRight className="size-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{trade.incoming ? `From ${trade.other}` : `To ${trade.other}`}</p>
                      <p className="text-xs text-muted-foreground">
                        {trade.giving.length} for {trade.receiving.length}
                        {trade.cashCents > 0 ? ` · ${formatMoney(trade.cashCents)}` : ""} · {gameDate(trade.createdAt)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {trade.giving.length > 0 && <><span className="font-semibold text-foreground/80">You give:</span> {gameList(trade.giving)}</>}
                        {trade.giving.length > 0 && trade.receiving.length > 0 && " · "}
                        {trade.receiving.length > 0 && <><span className="font-semibold text-foreground/80">You get:</span> {gameList(trade.receiving)}</>}
                        {trade.giving.length === 0 && trade.receiving.length === 0 && "Cash only"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase">
                      {trade.incoming ? "Your move" : "Awaiting reply"}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Card>
                </Link>
              );
            })}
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
                    <p className="truncate font-semibold">{matchup(o.groupId, o.opponent)}</p>
                    <p className="text-sm text-muted-foreground">
                      {o.seats} seat{o.seats > 1 ? "s" : ""} · {o.priceCents > 0 ? formatMoney(o.priceCents) : "Free"} · from {o.holder}
                    </p>
                    {o.seatLine && <p className="truncate text-xs font-semibold text-foreground/80">{o.seatLine}</p>}
                  </div>
                  {o.claimed ? <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">You asked</span> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
                </Card>
              </Link>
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
                    <p className="truncate font-semibold">{matchup(o.groupId, o.opponent)}</p>
                    <p className="text-sm text-muted-foreground">
                      {o.status === "awarded" ? "Awarded — handoff in progress" : `${o.claims} want${o.claims === 1 ? "s" : ""} it`}
                    </p>
                    {o.seatLine && <p className="truncate text-xs text-muted-foreground">{o.seatLine}</p>}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {!data.isFriendOnly && (
        <Section title="My next games" action={groupId ? <Link to="/g/$groupId/games" params={{ groupId }} search={{ holder: me.id }} className="text-sm font-semibold text-primary">See all</Link> : undefined}>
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
                        <TeamNamePill name={g.homeName} colors={g.homeColors} />
                      )}
                      <p className="truncate font-semibold">{g.homeName ? `${g.homeName} vs ` : "vs "}{g.opponent}</p>
                      <p className="truncate text-sm text-muted-foreground">{gameTime(g.startsAt)} · Seat{g.seats.length > 1 ? "s" : ""} {g.seats.join(", ")} · {g.groupName}</p>
                      {g.givenToFriend && <p className="text-xs font-semibold text-primary">Given to {g.givenToFriend} (friend)</p>}
                      {g.moved && <p className="text-xs font-bold text-accent">Game moved</p>}
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-2 pl-[calc(28px+0.75rem)] sm:pl-0">
                    {g.action && <GameStatusPill status={{ kind: g.action, holderId: me.id, withName: null, mine: true }} />}
                    <Button size="sm" onClick={() => setActionGame({ groupId: g.groupId, game: { id: g.gameId, startsAt: g.startsAt, opponent: g.opponent } })}>{offerOrTradeLabel(g.action)}</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Section>
      )}

      {actionGame && <OfferOrTradeSheet groupId={actionGame.groupId} game={actionGame.game} open onOpenChange={(o) => { if (!o) setActionGame(null); }} />}
      {openGame && <GroupGameSheet groupId={openGame.groupId} gameId={openGame.gameId} onClose={() => setOpenGame(null)} />}
    </AppShell>
  );
}
