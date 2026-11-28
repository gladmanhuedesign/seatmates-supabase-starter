-- 1. Notification choices + a pointer to the member's uploaded photo
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notify_offers boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_trades boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_group boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS avatar_path text;

-- 2. Deleting an account must not be blocked by accepted invites or held trade seats
ALTER TABLE public.group_invites DROP CONSTRAINT IF EXISTS group_invites_accepted_by_fkey;
ALTER TABLE public.group_invites
  ADD CONSTRAINT group_invites_accepted_by_fkey
  FOREIGN KEY (accepted_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.trade_reservations DROP CONSTRAINT IF EXISTS trade_reservations_holder_id_fkey;
ALTER TABLE public.trade_reservations
  ADD CONSTRAINT trade_reservations_holder_id_fkey
  FOREIGN KEY (holder_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 3. Private avatars bucket: a member may only touch the folder named after them
CREATE POLICY "avatars_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "avatars_select_own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "avatars_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "avatars_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);