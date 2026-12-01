import { Link, useLocation } from "@tanstack/react-router";
import { Bell, Home, MessagesSquare, Ticket, UserRound, UsersRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { chatInboxQuery, notificationsQuery } from "@/lib/queries";
import { ProfileMenu } from "@/components/profile-menu";
import type { CSSProperties, ReactNode } from "react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-extrabold ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <rect x="2" y="2" width="28" height="28" rx="8" className="fill-primary" />
        <path d="M9 19v-6a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v6M17 19v-6a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v6M7 19h18v3H7z" className="fill-none stroke-primary-foreground" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      Rowbird
    </span>
  );
}

const NAV = [
  { to: "/home" as const, label: "Home", icon: Home },
  { to: "/groups" as const, label: "Groups", icon: UsersRound },
  { to: "/tickets" as const, label: "My tickets", icon: Ticket },
  { to: "/profile" as const, label: "Profile", icon: UserRound },
];

/** The top bar shows the three working links; Profile opens as a menu. */
const TOP_LINKS = NAV.filter((l) => l.to !== "/profile");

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

/** Bell (every size) plus the Chat icon at the far right (top bar from 700px). */
function HeaderIcons({ onHero = false }: { onHero?: boolean }) {
  const notes = useUnreadNotifications();
  const chats = useUnreadChats();
  return (
    <div className="flex items-center gap-1.5">
      <Link to="/notifications" aria-label={notes ? `Notifications, ${notes} unread` : "Notifications"} className={iconBtn(onHero)} activeProps={{ className: "!text-primary" }}>
        <Bell className="size-5" />
        <Badge count={notes} />
      </Link>
      <Link to="/chat" aria-label={chats ? `Chat, ${chats} unread` : "Chat"} className={`${iconBtn(onHero)} hidden min-[700px]:grid`} activeProps={{ className: "!text-primary" }}>
        <MessagesSquare className="size-5" />
        <Badge count={chats} />
      </Link>
    </div>
  );
}

/** Main links in the top bar, shown on screens 700px and wider. */
function TopNav({ onHero = false }: { onHero?: boolean }) {
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-1 min-[700px]:flex">
      {TOP_LINKS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${onHero ? "bg-black/35 text-chalk backdrop-blur-sm hover:bg-black/55" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
          activeProps={{ className: "!text-primary" }}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
      <ProfileMenu onHero={onHero} />
    </nav>
  );
}

function BottomNav() {
  const chats = useUnreadChats();
  const items = [...NAV, { to: "/chat" as const, label: "Chat", icon: MessagesSquare }];
  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card min-[700px]:hidden">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground"
            activeProps={{ className: "text-primary" }}
          >
            <span className="relative">
              <Icon className="size-5" />
              {to === "/chat" && <Badge count={chats} />}
            </span>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function AppShell({
  title, back, action, hero, heroSize = "tall", lead, aside, asideFirst = true, children,
}: {
  title?: ReactNode;
  back?: ReactNode;
  action?: ReactNode;
  hero?: ReactNode;
  heroSize?: "tall" | "short";
  /** Full-width content above the main/side columns (e.g. group tabs). */
  lead?: ReactNode;
  /** Side column: sticky on the right on large screens, stacked on mobile. */
  aside?: ReactNode;
  /** On mobile, show the side column before the main content. */
  asideFirst?: boolean;
  children: ReactNode;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const backgroundClass = pathname === "/home" ? "app-background-home" : "";

  return (
    <div className={`min-h-screen bg-background pb-24 min-[700px]:pb-10 ${backgroundClass}`}>
      {hero ? (
        <header className={`relative w-full overflow-hidden ${heroSize === "short" ? "h-32 sm:h-40" : "h-56 sm:h-72"}`}>
          {hero}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
            <div className="pointer-events-auto mx-auto flex max-w-6xl items-start justify-between gap-3 px-4 py-3 text-chalk sm:px-6">
              <Link to="/home" aria-label="Rowbird home" className="rounded-lg transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/70">
                <Logo className="drop-shadow" />
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                <TopNav onHero />
                <HeaderIcons onHero />
              </div>
            </div>
          </div>
        </header>
      ) : (
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Link to="/home" aria-label="Rowbird home" className="rounded-lg transition hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60">
              <Logo />
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <TopNav />
            <HeaderIcons />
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
      <BottomNav />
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
export function DateStub({ iso }: { iso: string }) {
  const d = new Date(iso);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-field py-1.5 text-field-foreground">
      <span className="text-[10px] font-bold uppercase tracking-widest">{d.toLocaleDateString("en-US", { month: "short" })}</span>
      <span className="font-display text-2xl font-extrabold leading-none">{d.getDate()}</span>
      <span className="text-[10px] uppercase">{d.toLocaleDateString("en-US", { weekday: "short" })}</span>
    </div>
  );
}
