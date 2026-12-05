import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, LogOut, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberAvatar } from "@/components/member-avatar";
import { searchEmulationUsers } from "@/lib/emulation.functions";
import { getEmulatedUser, setEmulatedUser, type EmulatedUser } from "@/lib/emulation-state";

export function EmulationPicker() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const find = useServerFn(searchEmulationUsers);
  useEffect(() => { const timer = setTimeout(() => setDebounced(search), 250); return () => clearTimeout(timer); }, [search]);
  const query = useQuery({ queryKey: ["emulation-users", debounced], queryFn: () => find({ data: { search: debounced } }), retry: false });
  function start(user: EmulatedUser) {
    setEmulatedUser(user);
    // A full navigation discards route/query caches and pending requests from the previous identity.
    window.location.assign("/groups");
  }
  return <section className="pt-6">
    <h2 className="font-display text-2xl font-bold">Emulate a user</h2>
    <div className="relative mt-5 max-w-lg">
      <Search className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden />
      <Input aria-label="Search users" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name" className="pl-9" />
    </div>
    {query.isPending && <p role="status" className="py-6 text-muted-foreground">Loading users…</p>}
    {query.isError && <div className="py-6"><p className="text-muted-foreground">Couldn't load users.</p><Button variant="outline" onClick={() => void query.refetch()}>Try again</Button></div>}
    {!query.isPending && query.data?.length === 0 && <p className="py-6 text-muted-foreground">No users found.</p>}
    <ul className="mt-5 flex flex-col gap-2.5">
      {query.data?.map((user) => <li key={user.id} className="flex items-center gap-3 rounded-lg border bg-card p-4">
        <MemberAvatar name={user.name} avatar={user.avatar} size={36} />
        <span className="min-w-0 flex-1 break-words font-semibold">{user.name}</span>
        <Button size="sm" variant="secondary" onClick={() => start(user)}><Eye className="size-4" />View as</Button>
      </li>)}
    </ul>
  </section>;
}

export function EmulationBanner() {
  const [user, setUser] = useState<EmulatedUser | null>(null);
  const banner = useRef<HTMLDivElement>(null);
  useEffect(() => { setUser(getEmulatedUser()); }, []);
  useEffect(() => {
    if (!user || !banner.current) return;
    document.body.classList.add("emulation-active");
    const measure = () => document.documentElement.style.setProperty("--emulation-banner-height", `${banner.current?.getBoundingClientRect().height ?? 0}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(banner.current);
    return () => { observer.disconnect(); document.body.classList.remove("emulation-active"); document.documentElement.style.removeProperty("--emulation-banner-height"); };
  }, [user]);
  if (!user) return null;
  function exit() { setEmulatedUser(null); window.location.assign("/admin"); }
  return <div ref={banner} role="status" className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-accent bg-background px-4 py-3 text-foreground">
    <div className="flex min-w-0 items-center gap-2"><Users className="size-4 shrink-0 text-accent" /><MemberAvatar name={user.name} avatar={user.avatar} size={24} /><span className="break-words text-sm">Viewing as <strong>{user.name}</strong> <span className="text-accent">· Changes are real</span></span></div>
    <Button size="sm" variant="outline" onClick={exit}><LogOut className="size-4" />Exit emulation</Button>
  </div>;
}