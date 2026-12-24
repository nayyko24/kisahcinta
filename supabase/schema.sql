create table profiles (id uuid primary key references auth.users, name text not null, theme text not null default 'sakura');
create table posts (id bigint generated always as identity primary key, user_id uuid not null default auth.uid() references profiles, path text not null, caption text, is_video boolean not null default false, created_at timestamptz not null default now());
create table likes (post_id bigint references posts on delete cascade, user_id uuid default auth.uid() references profiles, primary key (post_id, user_id));
create table comments (id bigint generated always as identity primary key, post_id bigint not null references posts on delete cascade, user_id uuid not null default auth.uid() references profiles, body text not null, created_at timestamptz not null default now());

-- hanya dua akun yang terdaftar di profiles yang boleh mengakses
create function is_member() returns boolean language sql security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid()) $$;

alter table profiles enable row level security;
alter table posts enable row level security;
alter table likes enable row level security;
alter table comments enable row level security;
create policy baca on profiles for select using (is_member());
create policy ubah on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy baca on posts for select using (is_member());
create policy tulis on posts for insert with check (is_member() and user_id = auth.uid());
create policy baca on likes for select using (is_member());
create policy tulis on likes for insert with check (is_member() and user_id = auth.uid());
create policy hapus on likes for delete using (user_id = auth.uid());
create policy baca on comments for select using (is_member());
create policy tulis on comments for insert with check (is_member() and user_id = auth.uid());

insert into storage.buckets (id, name, public) values ('kenangan', 'kenangan', false);
create policy kenangan_baca on storage.objects for select using (bucket_id = 'kenangan' and public.is_member());
create policy kenangan_tulis on storage.objects for insert with check (bucket_id = 'kenangan' and public.is_member());

alter publication supabase_realtime add table profiles, posts, likes, comments;

-- Jalankan setelah membuat 2 user (ganti emailnya):
-- insert into profiles (id, name) select id, 'Andre' from auth.users where email = 'andre@contoh.com';
-- insert into profiles (id, name) select id, 'Tari' from auth.users where email = 'tari@contoh.com';
