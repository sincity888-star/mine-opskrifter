-- Mine Opskrifter – Supabase database-skema
-- Kør denne SQL i Supabase SQL Editor for at aktivere sky-synkronisering mellem mobil og tablet.

create extension if not exists "pgcrypto";

-- 0. Husstande / Familiekoder
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_hash text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists households_code_hash_idx on public.households (code_hash);

-- 1. Opskrifter
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  title text not null,
  description text default '',
  image_url text default '',
  category text not null default 'Aftensmad',
  tags text[] not null default '{}',
  prep_minutes integer,
  cook_minutes integer,
  servings integer not null default 4,
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  notes text default '',
  source_url text default '',
  source_type text not null default 'manual',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_created_at_idx on public.recipes (created_at desc);
create index if not exists recipes_category_idx on public.recipes (category);
create index if not exists recipes_is_favorite_idx on public.recipes (is_favorite);
create index if not exists recipes_household_id_idx on public.recipes (household_id);

-- 2. Indkøbsliste
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  name text not null,
  amount text default '',
  unit text default '',
  recipe_id uuid references public.recipes(id) on delete set null,
  recipe_title text default '',
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists shopping_items_created_at_idx on public.shopping_items (created_at desc);
create index if not exists shopping_items_household_id_idx on public.shopping_items (household_id);

-- 2b. Ugeplan (Man-Søn)
create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  plan_date text not null,
  recipe_id uuid references public.recipes(id) on delete set null,
  custom_title text not null default '',
  servings integer not null default 4,
  sort_order integer not null default 0,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meal_plans_plan_date_idx on public.meal_plans (plan_date asc);
create index if not exists meal_plans_recipe_id_idx on public.meal_plans (recipe_id);
create index if not exists meal_plans_household_id_idx on public.meal_plans (household_id);

-- 3. Opdater updated_at automatisk
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists recipes_updated_at on public.recipes;
create trigger recipes_updated_at
  before update on public.recipes
  for each row execute function public.handle_updated_at();

drop trigger if exists meal_plans_updated_at on public.meal_plans;
create trigger meal_plans_updated_at
  before update on public.meal_plans
  for each row execute function public.handle_updated_at();

-- 4. Row Level Security (åben for husstands-app i v1 uden login)
-- Tip: Hvis du senere tilføjer login i v2, udskift politikkerne med auth.uid() = user_id.
alter table public.households enable row level security;
alter table public.recipes enable row level security;
alter table public.shopping_items enable row level security;
alter table public.meal_plans enable row level security;

drop policy if exists "Allow household table access" on public.households;
create policy "Allow household table access"
  on public.households for all
  using (true)
  with check (true);

drop policy if exists "Allow household access to recipes" on public.recipes;
create policy "Allow household access to recipes"
  on public.recipes for all
  using (true)
  with check (true);

drop policy if exists "Allow household access to shopping_items" on public.shopping_items;
create policy "Allow household access to shopping_items"
  on public.shopping_items for all
  using (true)
  with check (true);

drop policy if exists "Allow household access to meal_plans" on public.meal_plans;
create policy "Allow household access to meal_plans"
  on public.meal_plans for all
  using (true)
  with check (true);

-- 5. Storage bucket til opskriftsbilleder (valgfrit, hvis du vil gemme billeder som filer i Supabase)
insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read recipe images" on storage.objects;
create policy "Public read recipe images"
  on storage.objects for select
  using (bucket_id = 'recipe-images');

drop policy if exists "Public upload recipe images" on storage.objects;
create policy "Public upload recipe images"
  on storage.objects for insert
  with check (bucket_id = 'recipe-images');

drop policy if exists "Public delete recipe images" on storage.objects;
create policy "Public delete recipe images"
  on storage.objects for delete
  using (bucket_id = 'recipe-images');

-- 6. Aktivér Realtime live-synk mellem mobil, tablet og PC
do $$
begin
  alter publication supabase_realtime add table public.recipes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.shopping_items;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.meal_plans;
exception when duplicate_object then null;
end $$;
