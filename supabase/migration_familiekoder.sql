-- Mine Opskrifter – Migration til Flere Familiekoder (Fase 1)
-- Kør denne SQL i Supabase SQL Editor.
-- Dine eksisterende opskrifter, indkøbsvarer og ugeplaner bevares 100 %
-- og knyttes automatisk til din husstand, første gang du logger ind med din nuværende kode.

create extension if not exists "pgcrypto";

-- 1. Ny tabel: Husstande / Familiekoder
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_hash text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists households_code_hash_idx on public.households (code_hash);

-- 2. Tilføj household_id til eksisterende tabeller
alter table public.recipes
  add column if not exists household_id uuid references public.households(id) on delete cascade;

alter table public.shopping_items
  add column if not exists household_id uuid references public.households(id) on delete cascade;

alter table public.meal_plans
  add column if not exists household_id uuid references public.households(id) on delete cascade;

create index if not exists recipes_household_id_idx on public.recipes (household_id);
create index if not exists shopping_items_household_id_idx on public.shopping_items (household_id);
create index if not exists meal_plans_household_id_idx on public.meal_plans (household_id);

-- 3. Row Level Security på households (Fase 1 familiekoder – opgraderes til auth.uid() i Fase 2)
alter table public.households enable row level security;

drop policy if exists "Allow household table access" on public.households;
create policy "Allow household table access"
  on public.households for all
  using (true)
  with check (true);
