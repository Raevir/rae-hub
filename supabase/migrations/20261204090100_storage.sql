-- Storage for images that the desktop app keeps in its app data folder:
--
-- - `backgrounds` (private): task background images. The app shows them through signed URLs.
-- - `genre-icons` (public): genre icons. Public, so they load like a normal image.
--
-- Files live under a folder named after their owner's user id, e.g.
-- `backgrounds/<user id>/images/12_1733300000_<uuid>.png`. Users can only list, upload, change and
-- delete files in their own folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('backgrounds', 'backgrounds', false, 10485760,
    array['image/png', 'image/jpeg', 'image/webp']),
  ('genre-icons', 'genre-icons', true, 1048576,
    array['image/png', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon']);

create policy "Users manage images in their own folder" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('backgrounds', 'genre-icons')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('backgrounds', 'genre-icons')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
