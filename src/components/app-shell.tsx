import { Link, useLocation } from "@tanstack/react-router";
import { ArrowLeftRight, Bell, CalendarDays, Home, MessagesSquare, Tag, UsersRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { chatInboxQuery, friendHomeQuery, groupsQuery, notificationsQuery } from "@/lib/queries";
import { friendNavItems, navMode } from "@/lib/friend-nav";
import { ProfileMenu } from "@/components/profile-menu";
import { GroupSwitcher } from "@/components/group-switcher";
import { useAllGroupsView, useCurrentGroup } from "@/lib/current-group";
import { teamAccent } from "@/lib/team-colors";
import { useEffect, type CSSProperties, type ReactNode } from "react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img src="/brand/rowbird-logo.svg" alt="Rowbird" width={124} height={28} className="h-7 w-auto" />
    </span>
  );
}

type NavItem = { key: string; label: string; icon: typeof Home; to: string; params?: { groupId: string }; search?: Record<string, string>; exact?: boolean; badge?: number };

/** Home · Games · Trades · Circles · Chat for members; Home · Offers · Chat for friends. All scoped to the current group. */
function useNavItems(current: ReturnType<typeof useCurrentGroup>, allView: boolean): NavItem[] {
  const { groupId, isMember } = current;
  if (!groupId) return [];
  const params = { groupId };
  if (allView) {
    return [
      { key: "home", label: "Home", icon: Home, to: "/groups", exact: true },
      { key: "games", label: "Games", icon: CalendarDays, to: "/games" },
      { key: "trades", label: "Trades", icon: ArrowLeftRight, to: "/trades" },
    ];
  }
  if (!isMember) {
    return [
      { key: "home", label: "Home", icon: Home, to: "/g/$groupId", params, exact: true },
      { key: "offers", label: "Offers", icon: Tag, to: "/g/$groupId/offers", params },
    ];
  }
  return [
    { key: "home", label: "Home", icon: Home, to: "/g/$groupId", params, exact: true },
    { key: "games", label: "Games", icon: CalendarDays, to: "/g/$groupId/games", params },
    { key: "trades", label: "Trades", icon: ArrowLeftRight, to: "/g/$groupId/trades", params },
    { key: "circles", label: "Circles", icon: UsersRound, to: "/g/$groupId/circles", params },
  ];
}

const FRIEND_ICONS = { home: Home, chat: MessagesSquare, notifications: Bell } as const;

/** Friend-only users (linked contacts with no group): Home · Chat · Notifications. Null for everyone else. */
function useFriendNav(): NavItem[] | null {
  const { data: groups } = useQuery(groupsQuery());
  const noGroups = groups !== undefined && groups.length === 0;
  const { data: home } = useQuery({ ...friendHomeQuery(), enabled: noGroups });
  if (navMode({ hasGroups: !noGroups, isFriend: !!home?.isFriend }) !== "friend") return null;
  return friendNavItems(home?.unread_notifications ?? 0).map((i) => ({ ...i, icon: FRIEND_ICONS[i.key], exact: i.key === "home" }));
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-foreground ring-2 ring-background">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function useUnreadChats() {
  const { data } = useQuery(chatInboxQuery());
  return (data ?? []).reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0);
}

function useUnreadNotifications() {
  const { data } = useQuery(notificationsQuery());
  return data?.unread ?? 0;
}

const iconBtn = (onHero: boolean) =>
  `relative grid size-9 shrink-0 place-items-center rounded-full transition ${onHero ? "bg-black/45 text-chalk ring-1 ring-white/30 backdrop-blur-sm hover:bg-black/60" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`;

/** Chat, bell and the avatar menu: global across groups, set apart from the group nav. */
function HeaderIcons({ onHero = false, friend = false }: { onHero?: boolean; friend?: boolean }) {
  if (friend) {
    return (
      <div className={`flex items-center gap-1.5 min-[700px]:ml-1 min-[700px]:border-l min-[700px]:pl-3 ${onHero ? "border-white/25" : "border-border"}`}>
        <ProfileMenu onHero={onHero} />
      </div>
    );
  }
  return <MemberHeaderIcons onHero={onHero} />;
}

function MemberHeaderIcons({ onHero }: { onHero: boolean }) {
  const notes = useUnreadNotifications();
  const chats = useUnreadChats();
  return (
    <div className={`flex items-center gap-1.5 min-[700px]:ml-1 min-[700px]:border-l min-[700px]:pl-3 ${onHero ? "border-white/25" : "border-border"}`}>
      <Link to="/chat" aria-label={chats ? `Chat, ${chats} unread` : "Chat"} className={iconBtn(onHero)} activeProps={{ className: "!text-primary" }}>
        <MessagesSquare className="size-5" />
        <Badge count={chats} />
      </Link>
      <Link to="/notifications" aria-label={notes ? `Notifications, ${notes} unread` : "Notifications"} className={iconBtn(onHero)} activeProps={{ className: "!text-primary" }}>
        <Bell className="size-5" />
        <Badge count={notes} />
      </Link>
      <ProfileMenu onHero={onHero} />
    </div>
  );
}

function NavLink({ item, className, activeClassName, children }: { item: NavItem; className: string; activeClassName: string; children: ReactNode }) {
  return (
    <Link
      to={item.to as "/g/$groupId"}
      params={item.params as { groupId: string }}
      {...(item.search ? { search: item.search as never } : {})}
      activeOptions={{ exact: !!item.exact, includeSearch: false }}
      className={className}
      activeProps={{ className: activeClassName }}
    >
      {children}
    </Link>
  );
}

/** Main links in the top bar, shown on screens 700px and wider. */
function TopNav({ items, onHero = false }: { items: NavItem[]; onHero?: boolean }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-1 min-[700px]:flex">
      {items.map((item) => (
        <NavLink
          key={item.key}
          item={item}
          className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${onHero ? "bg-black/35 text-chalk backdrop-blur-sm hover:bg-black/55" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
          activeClassName="!text-primary"
        >
          <item.icon className="size-4" />
          {item.label}
          {item.badge ? <Badge count={item.badge} /> : null}
        </NavLink>
      ))}
    </nav>
  );
}

function BottomNav({ items }: { items: NavItem[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card min-[700px]:hidden">
      <div className="mx-auto grid max-w-2xl" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => (
          <NavLink key={item.key} item={item} className="flex flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground" activeClassName="text-primary">
            <span className="relative">
              <item.icon className="size-5" />
              {item.badge ? <Badge count={item.badge} /> : null}
            </span>
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function LogoLink({ groupId, onHero }: { groupId: string | null; onHero: boolean }) {
  const cls = `shrink-0 rounded-lg transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 ${onHero ? "focus-visible:ring-primary-foreground/70" : "focus-visible:ring-primary/60"}`;
  return groupId ? (
    <Link to="/g/$groupId" params={{ groupId }} aria-label="Rowbird — group home" className={cls}><Logo className={onHero ? "drop-shadow" : ""} /></Link>
  ) : (
    <Link to="/home" aria-label="Rowbird home" className={cls}><Logo className={onHero ? "drop-shadow" : ""} /></Link>
  );
}

export function AppShell({
  title, back, action, hero, heroSize = "tall", lead, aside, asideFirst = true, groupId, children,
}: {
  title?: ReactNode;
  back?: ReactNode;
  action?: ReactNode;
  hero?: ReactNode;
  heroSize?: "tall" | "short";
  /** Full-width content above the main/side columns. */
  lead?: ReactNode;
  /** Side column: sticky on the right on large screens, stacked on mobile. */
  aside?: ReactNode;
  /** On mobile, show the side column before the main content. */
  asideFirst?: boolean;
  /** The group this page belongs to when it isn't in the URL (offers, chats). */
  groupId?: string | null;
  children: ReactNode;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const backgroundClass = pathname === "/groups" ? "app-background-home" : "";
  const current = useCurrentGroup(groupId);
  const allView = useAllGroupsView(pathname, current.groups.length, !!groupId);
  const memberItems = useNavItems(current, allView);
  const friendItems = useFriendNav();
  const items = friendItems ?? memberItems;
  const left = (onHero: boolean) => (
    <div className="flex min-w-0 items-center gap-2">
      <LogoLink groupId={current.groupId} onHero={onHero} />
      {current.groups.length > 0 && <GroupSwitcher current={current} allView={allView} onHero={onHero} />}
    </div>
  );

  // Group pages take a decorative accent from their team; everywhere else it stays white (the :root default).
  const accent = (pathname.startsWith("/g/") || !!groupId) && current.group?.colors ? teamAccent(current.group.colors) : null;
  // Sheets and dialogs render outside this wrapper, so mirror the accent on <body> for them.
  useEffect(() => {
    if (!accent) return;
    document.body.style.setProperty("--team-accent", accent);
    return () => { document.body.style.removeProperty("--team-accent"); };
  }, [accent]);

  return (
    <div style={accent ? ({ "--team-accent": accent } as CSSProperties) : undefined} className={`min-h-screen bg-background ${items.length ? "pb-24" : "pb-10"} min-[700px]:pb-10 ${backgroundClass}`}>
      {hero ? (
        <header className={`relative w-full overflow-hidden ${heroSize === "short" ? "h-32 sm:h-40" : "h-56 sm:h-72"}`}>
          {hero}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
            <div className="pointer-events-auto mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-chalk sm:px-6">
              {left(true)}
              <div className="flex shrink-0 items-center gap-2">
                <TopNav items={items} onHero />
                <HeaderIcons onHero friend={!!friendItems} />
              </div>
            </div>
          </div>
        </header>
      ) : (
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          {left(false)}
          <div className="flex shrink-0 items-center gap-2">
            <TopNav items={items} />
            <HeaderIcons friend={!!friendItems} />
          </div>
        </div>
      </header>
      )}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {((!hero && title) || back || action) && (
          <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {back}
              {!hero && title && <h1 className="truncate font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>}
            </div>
            {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
          </div>
        )}
        {lead}
        {aside ? (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
            <aside className={`min-w-0 lg:sticky lg:top-6 lg:order-2 ${asideFirst ? "" : "order-2"}`}>{aside}</aside>
            <div className="min-w-0 lg:order-1">{children}</div>
          </div>
        ) : (
          children
        )}
      </main>
      <BottomNav items={items} />
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed bg-card/50 px-4 py-6 text-center text-sm text-muted-foreground">{children}</div>;
}

export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties | undefined }) {
  return <div className={`rounded-xl border bg-card shadow-card ${className}`} style={style}>{children}</div>;
}

/** Ticket-stub date block. */
export function DateStub({ iso, neutral = false }: { iso: string; neutral?: boolean }) {
  const d = new Date(iso);
  return (
    <span className={`flex w-14 shrink-0 flex-col items-center rounded-lg py-1.5 ${neutral ? "bg-secondary text-muted-foreground" : "date-tile"}`}>
      <span className="text-[10px] font-bold uppercase tracking-widest">{d.toLocaleDateString("en-US", { month: "short" })}</span>
      <span className="font-display text-2xl font-extrabold leading-none text-chalk">{d.getDate()}</span>
      <span className="text-[10px] uppercase">{d.toLocaleDateString("en-US", { weekday: "short" })}</span>
    </span>
  );
}
