create table if not exists public.fichajes (
  id uuid primary key default gen_random_uuid(),
  operario text,
  fecha text,
  entrada text,
  pausa_inicio text,
  pausa_segundos integer default 0,
  pausa_total text default '00:00:00',
  salida text,
  total_efectivo text,
  ubicacion text,
  estado text default 'En jornada',
  created_at timestamptz default now()
);

alter table public.fichajes enable row level security;

create policy "Permitir acceso en fichajes"
  on public.fichajes
  for all
  using (true)
  with check (true);
