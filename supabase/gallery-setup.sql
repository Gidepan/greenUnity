create table if not exists public.gallery_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_media (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id),
  object_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  title text not null check (char_length(title) between 1 and 120),
  caption text not null default '' check (char_length(caption) <= 500),
  created_at timestamptz not null default now()
);

alter table public.gallery_admins enable row level security;
alter table public.gallery_media enable row level security;

grant select on public.gallery_admins to authenticated;
grant select on public.gallery_media to anon, authenticated;
grant insert, delete on public.gallery_media to authenticated;

drop policy if exists "Gallery admins can read own membership" on public.gallery_admins;
create policy "Gallery admins can read own membership"
  on public.gallery_admins for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Gallery media is public" on public.gallery_media;
create policy "Gallery media is public"
  on public.gallery_media for select to anon, authenticated
  using (true);

drop policy if exists "Gallery admins can add media" on public.gallery_media;
create policy "Gallery admins can add media"
  on public.gallery_media for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.gallery_admins
      where gallery_admins.user_id = (select auth.uid())
    )
  );

drop policy if exists "Gallery admins can remove media" on public.gallery_media;
create policy "Gallery admins can remove media"
  on public.gallery_media for delete to authenticated
  using (
    exists (
      select 1 from public.gallery_admins
      where gallery_admins.user_id = (select auth.uid())
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gallery-media',
  'gallery-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Gallery media files are public" on storage.objects;
create policy "Gallery media files are public"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'gallery-media');

drop policy if exists "Gallery admins can upload media files" on storage.objects;
create policy "Gallery admins can upload media files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'gallery-media'
    and exists (
      select 1 from public.gallery_admins
      where gallery_admins.user_id = (select auth.uid())
    )
  );

drop policy if exists "Gallery admins can delete media files" on storage.objects;
create policy "Gallery admins can delete media files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'gallery-media'
    and exists (
      select 1 from public.gallery_admins
      where gallery_admins.user_id = (select auth.uid())
    )
  );
