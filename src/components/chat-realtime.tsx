import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getEmulatedUser } from "@/lib/emulation-state";

/** Broadcasts carry no message data; every refresh still passes server access checks. */
export function ChatRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    // The real session cannot subscribe to another user's private channel; polling remains active.
    if (getEmulatedUser()) return;
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let identity: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (timer || disposed) return;
      timer = setTimeout(() => {
        timer = undefined;
        for (const key of ["chat-inbox", "chat-thread", "group-chat", "offer-chat"]) {
          void qc.invalidateQueries({ queryKey: [key] });
        }
      }, 100);
    };
    const connect = async (session: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]) => {
      if (disposed) return;
      const userId = session?.user.id ?? null;
      if (!session || userId !== identity) {
        if (channel) void supabase.removeChannel(channel);
        channel = null;
        identity = userId;
      }
      if (!session) return;
      await supabase.realtime.setAuth(session.access_token);
      if (disposed || identity !== userId || channel) return;
      channel = supabase.channel(`chat:user:${userId}`, { config: { private: true } })
        .on("broadcast", { event: "chat_changed" }, refresh)
        .subscribe((status) => { if (status === "SUBSCRIBED") refresh(); });
    };
    void supabase.auth.getSession().then(({ data }) => connect(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Avoid awaiting auth calls inside Supabase's auth callback.
      setTimeout(() => { void connect(session); }, 0);
    });
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      data.subscription.unsubscribe();
      if (timer) clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
      window.removeEventListener("focus", refresh);
    };
  }, [qc]);
  return null;
}