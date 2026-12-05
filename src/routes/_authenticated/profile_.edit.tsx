import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Card, Section } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MemberAvatar } from "@/components/member-avatar";
import { meQuery } from "@/lib/queries";
import { clearAvatar, setAvatarPath, updateProfile } from "@/lib/profile.functions";
import { avatarPathFor, makeAvatarBlob } from "@/lib/avatar-upload";
import { errMsg } from "@/lib/format";
import { getEmulatedUser } from "@/lib/emulation-state";

export const Route = createFileRoute("/_authenticated/profile_/edit")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Your profile — Rowbird" },
      { name: "description", content: "Change the name and photo your group sees." },
      { property: "og:title", content: "Your profile — Rowbird" },
      { property: "og:description", content: "Change the name and photo your group sees." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: EditProfilePage,
});

function EditProfilePage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const qc = useQueryClient();
  const save = useServerFn(updateProfile);
  const setPath = useServerFn(setAvatarPath);
  const removePhoto = useServerFn(clearAvatar);
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    first_name: me.first_name ?? "",
    last_name: me.last_name ?? "",
    avatar_url: me.avatar_url ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await save({ data: f });
      await qc.invalidateQueries();
      toast.success("Profile saved");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(false);
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    if (getEmulatedUser()) { toast.error("Photo uploads aren't available while emulating. Exit emulation to change photos."); return; }
    setUploading(true);
    try {
      const blob = await makeAvatarBlob(file);
      const path = avatarPathFor(me.id);
      const { error } = await supabase.storage.from("avatars").upload(path, blob, {
        contentType: "image/jpeg",
        upsert: true,
      });
      if (error) throw error;
      await setPath({ data: { path } });
      await qc.invalidateQueries();
      toast.success("Photo updated");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onRemove() {
    setUploading(true);
    try {
      await removePhoto();
      await qc.invalidateQueries();
      toast.success("Photo removed");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setUploading(false);
  }

  return (
    <AppShell title="Profile" back>
      <Section title="Your photo">
        <Card className="flex items-center gap-4 p-4">
          <MemberAvatar name={me.display_name} avatar={me.avatar} size={72} />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-muted-foreground">
              Shows next to your name in chat, in member lists and on the games you hold.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? "Working…" : me.avatar ? "Change photo" : "Add photo"}
              </Button>
              {me.avatar && (
                <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={onRemove}>
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void onPick(e.target.files?.[0])}
            />
          </div>
        </Card>
      </Section>

      <form onSubmit={onSave}>
        <Section title="Your name">
          <Card className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="first_name">First name</Label>
                <Input id="first_name" value={f.first_name} onChange={set("first_name")} required maxLength={40} autoComplete="given-name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="last_name">Last name</Label>
                <Input id="last_name" value={f.last_name} onChange={set("last_name")} required maxLength={40} autoComplete="family-name" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Your group sees this name on games you hold and on your messages.</p>
          </Card>
        </Section>
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </AppShell>
  );
}
