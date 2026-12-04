import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { photoKeySchema, photoCandidateSchema, reusablePhotoLicense } from './stadium-photo-library';
import { z } from 'zod';

export const listAdminStadiumPhotos = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: admin, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
  if (error || admin?.role !== 'admin') throw new Error('Only Rowbird admins can manage photos');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const [teams, photos] = await Promise.all([db.from('teams').select('name,league_id').order('name'), db.from('stadium_photos').select('*')]);
  if (teams.error || photos.error) throw new Error("Couldn't load stadium photos");
  return { teams: [...new Map((teams.data ?? []).map((t) => [t.name, t])).values()], photos: photos.data ?? [] };
});

export const manageStadiumPhoto = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input) => photoKeySchema.extend({ action: z.enum(['check', 'approve', 'reject', 'resize', 'remove']) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (error || admin?.role !== 'admin') throw new Error('Only Rowbird admins can manage photos');
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const team = await db.from('teams').select('id').eq('name', data.teamName).limit(1);
    if (team.error || !team.data?.length) throw new Error('Unknown team');
    if (data.action === 'remove') {
      if (data.view !== 'interior') throw new Error('Only interior photos can be removed');
      // Retain the row and archived file: pinned + empty means an explicit default choice.
      const { error } = await db.from('stadium_photos').upsert({ team_name: data.teamName, view_type: 'interior', storage_path: null, candidate: null, pinned: true, credit: '', license: '', source: '', license_url: '', original_url: '', last_error: null }, { onConflict: 'team_name,view_type' });
      if (error) throw new Error("Couldn't remove photo");
      return { ok: true };
    }
    if (data.action === 'resize') {
      const { storePhotoSizes } = await import('./stadium-photo-library.server');
      const { data: photos, error } = await db.from('stadium_photos').select('storage_path,candidate').eq('team_name', data.teamName);
      if (error) throw new Error("Couldn't load photos");
      for (const photo of photos ?? []) {
        if (photo.storage_path) await storePhotoSizes(photo.storage_path);
        const candidate = photoCandidateSchema.safeParse(photo.candidate);
        if (candidate.success) await storePhotoSizes(candidate.data.storage_path);
      }
      return { ok: true };
    }
    if (data.action === 'check') {
      const { checkTeamPhotos } = await import('./stadium-photo-library.server');
      await checkTeamPhotos(data.teamName);
      return { ok: true };
    }
    const { data: row, error: readError } = await db.from('stadium_photos').select('candidate').eq('team_name', data.teamName).eq('view_type', data.view).single();
    const candidate = photoCandidateSchema.safeParse(row?.candidate);
    if (readError || !candidate.success) throw new Error('No replacement awaiting review');
    const update = data.action === 'approve' ? { ...candidate.data, candidate: null, pinned: true } : { candidate: null };
    const { error: writeError, data: changed } = await db.from('stadium_photos').update(update).eq('team_name', data.teamName).eq('view_type', data.view).eq('candidate->>storage_path', candidate.data.storage_path).select('team_name');
    if (writeError || !changed?.length) throw new Error('Photo changed; refresh and try again');
    if (data.action === 'reject') await db.storage.from('stadium-photos').remove([candidate.data.storage_path]);
    return { ok: true };
  });

export const searchStadiumPhotos = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ query: z.string().trim().min(2).max(200), offset: z.number().int().min(0).max(1000).default(0) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (error || admin?.role !== 'admin') throw new Error('Only Rowbird admins can manage photos');
    const { searchCommonsPhotos } = await import('./stadium-photo-search.server');
    return searchCommonsPhotos(data.query, data.offset);
  });

export const chooseStadiumPhoto = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input) => photoKeySchema.extend({ title: z.string().startsWith('File:').max(300), venue: z.string().trim().min(1).max(200) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (error || admin?.role !== 'admin') throw new Error('Only Rowbird admins can manage photos');
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const team = await db.from('teams').select('id').eq('name', data.teamName).limit(1);
    if (team.error || !team.data?.length) throw new Error('Unknown team');
    const { selectCommonsPhoto } = await import('./stadium-photo-search.server');
    return selectCommonsPhoto(data.teamName, data.view, data.title, data.venue);
  });

export const uploadStadiumPhoto = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input) => {
    if (!(input instanceof FormData)) throw new Error('Choose a photo');
    const fields = photoKeySchema.extend({ venue: z.string().trim().min(1).max(200), credit: z.string().trim().min(1).max(300), license: z.string().trim().min(1).max(100), source: z.union([z.literal(''), z.url().startsWith('https://')]), licenseUrl: z.union([z.literal(''), z.url().startsWith('https://')]) }).parse(Object.fromEntries(input.entries()));
    const file = input.get('file');
    if (!(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error('Choose a photo under 10 MB');
    if (!reusablePhotoLicense(fields.license)) throw new Error('Choose a supported reuse license');
    if (fields.license !== 'Own photo' && fields.license !== 'Public domain' && (!fields.source || !fields.licenseUrl)) throw new Error('Add the source and license links');
    return { ...fields, file };
  }).handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (error || admin?.role !== 'admin') throw new Error('Only Rowbird admins can manage photos');
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const team = await db.from('teams').select('id').eq('name', data.teamName).limit(1);
    if (team.error || !team.data?.length) throw new Error('Unknown team');
    const { storePhotoBytes } = await import('./stadium-photo-library.server');
    const path = await storePhotoBytes(new Uint8Array(await data.file.arrayBuffer()), data.teamName, data.view);
    const { error: writeError } = await db.from('stadium_photos').upsert({ team_name: data.teamName, view_type: data.view, storage_path: path, venue: data.venue, credit: data.credit, license: data.license, source: data.source || 'https://rowbird.app', license_url: data.licenseUrl, original_url: '', pinned: true }, { onConflict: 'team_name,view_type' });
    if (writeError) { await db.storage.from('stadium-photos').remove([path]); throw new Error("Couldn't save photo"); }
    return { ok: true };
  });