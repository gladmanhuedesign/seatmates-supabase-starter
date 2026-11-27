import { Link } from "@tanstack/react-router";
import { Home, MessagesSquare, Ticket, UserRound, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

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

export function AppShell({ title, back, action, hero, children }: { title?: ReactNode; back?: ReactNode; action?: ReactNode; hero?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background pb-24">
      {hero ? (
        <header className="relative h-56 w-full overflow-hidden sm:h-72">
          {hero}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
            <div className="pointer-events-auto mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-chalk">
              <div className="flex min-w-0 items-center gap-2 drop-shadow">
                {back}
                {title ? <h1 className="truncate font-display text-2xl font-extrabold">{title}</h1> : <Logo />}
              </div>
              <div className="shrink-0">{action}</div>
            </div>
          </div>
        </header>
      ) : (
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {back}
            {title ? <h1 className="truncate font-display text-2xl font-extrabold">{title}</h1> : <Logo />}
          </div>
          <div className="shrink-0">{action}</div>
        </div>
      </header>
      )}
      <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {[
            { to: "/home" as const, label: "Home", icon: Home },
            { to: "/groups" as const, label: "Groups", icon: UsersRound },
            { to: "/chat" as const, label: "Chat", icon: MessagesSquare },
            { to: "/tickets" as const, label: "My tickets", icon: Ticket },
            { to: "/profile" as const, label: "Profile", icon: UserRound },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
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

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border bg-card shadow-card ${className}`}>{children}</div>;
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
