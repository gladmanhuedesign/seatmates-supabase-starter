import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronDown,
  Plus,
  CreditCard,
  HelpCircle,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
  FileText,
  Shield,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MemberAvatar } from "@/components/member-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { meQuery } from "@/lib/queries";
import { amSiteAdmin } from "@/lib/waitlist.functions";
import { setEmulatedUser } from "@/lib/emulation-state";

/**
 * The Profile button in the top bar. It opens the same six choices the
 * phone hub page lists, so there is one menu on every size of screen.
 */
export function ProfileMenu({ onHero = false }: { onHero?: boolean }) {
  const qc = useQueryClient();
  const check = useServerFn(amSiteAdmin);
  const { data: me } = useQuery(meQuery());
  const { data: admin } = useQuery({ queryKey: ["site-admin"], queryFn: () => check() });

  async function signOut() {
    setEmulatedUser(null);
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    window.location.assign("/auth");
  }

  const trigger = `flex h-9 shrink-0 items-center gap-0.5 rounded-full pl-1 pr-1.5 text-sm font-semibold transition ${
    onHero
      ? "bg-black/35 text-chalk ring-1 ring-white/25 backdrop-blur-sm hover:bg-black/55"
      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
  }`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={trigger} aria-label="Profile menu">
        <MemberAvatar name={me?.display_name} avatar={me?.avatar} size={26} />
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-bold">{me?.display_name || "Your profile"}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile/edit">
            <UserRound /> Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/groups/new">
            <Plus /> Create a group
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/profile/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/profile/handles">
            <CreditCard /> Payment handles
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/profile/help">
            <HelpCircle /> Help
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/terms"><FileText /> Terms of Service</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/privacy"><Shield /> Privacy Policy</Link>
        </DropdownMenuItem>
        {admin?.admin && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/admin">
                <ShieldCheck /> Admin · Waitlist
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void signOut(); }} className="text-destructive">
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
