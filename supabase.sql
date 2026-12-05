-- ============================================================================
-- EL INGENIO DEL VALLE AZUL — ESQUEMA SUPABASE + POLÍTICAS RLS + STORAGE
-- ============================================================================
-- Instrucciones:
-- 1. Crea un proyecto nuevo en https://supabase.com
-- 2. Ve a SQL Editor -> New query, pega todo este archivo y presiona Run.
-- 3. Ve a Authentication -> Users -> Add user y crea tu cuenta con el correo
--    administrador (por defecto: gaorsystem@gmail.com) y tu contraseña segura.
-- 4. Copia Project URL y Publishable/Anon Key en tus variables de entorno:
--    VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (en Vercel y/o .env).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Lista de correos administradores autorizados
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

insert into public.admin_users (email)
values ('gaorsystem@gmail.com')
on conflict (email) do nothing;

alter table public.admin_users enable row level security;

drop policy if exists "Admin reads own email" on public.admin_users;
create policy "Admin reads own email"
on public.admin_users
for select
to authenticated
using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Función segura para validar si el usuario autenticado es administrador
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabla de productos y presentaciones
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  image text not null default '',
  badge text,
  award_note text,
  short_desc text not null default '',
  full_desc text not null default '',
  uses jsonb not null default '[]'::jsonb,
  shelf_life text not null default '',
  packaging text not null default '',
  registro_sanitario text,
  pairings jsonb not null default '[]'::jsonb,
  is_unique_price boolean not null default false,
  nutrition jsonb not null default '{"protein":"0 g","fat":"0 g","calcium":"0 mg"}'::jsonb,
  variants jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_sort on public.products (sort_order, name);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

alter table public.products enable row level security;

drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products"
on public.products
for select
to anon, authenticated
using (active = true or public.is_admin());

drop policy if exists "Admin inserts products" on public.products;
create policy "Admin inserts products"
on public.products
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "Admin updates products" on public.products;
create policy "Admin updates products"
on public.products
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admin deletes products" on public.products;
create policy "Admin deletes products"
on public.products
for delete
to authenticated
using (public.is_admin());

-- 3. Tabla de pedidos de clientes
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  order_mode text not null check (order_mode in ('MAYOR', 'MENOR')),
  voucher_type text not null check (voucher_type in ('Boleta', 'Factura', 'Sin comprobante')),
  ruc_number text,
  notes text,
  items jsonb not null,
  subtotal numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  has_consult_items boolean not null default false,
  status text not null default 'Pendiente de Yape'
    check (status in ('Pendiente de Yape', 'Pago verificado', 'En preparación', 'Enviado', 'Entregado', 'Cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_status on public.orders (status);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

alter table public.orders enable row level security;

-- Los clientes pueden crear pedidos nuevos (solo con estado inicial Pendiente de Yape)
drop policy if exists "Public creates valid orders" on public.orders;
create policy "Public creates valid orders"
on public.orders
for insert
to anon, authenticated
with check (
  status = 'Pendiente de Yape'
  and length(trim(customer_name)) >= 2
  and length(trim(customer_phone)) >= 6
  and length(trim(customer_address)) >= 3
  and jsonb_typeof(items) = 'array'
  and jsonb_array_length(items) > 0
);

-- Solo el administrador puede ver, actualizar estado o eliminar pedidos
drop policy if exists "Admin reads all orders" on public.orders;
create policy "Admin reads all orders"
on public.orders
for select
to authenticated
using (public.is_admin());

drop policy if exists "Admin updates orders" on public.orders;
create policy "Admin updates orders"
on public.orders
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admin deletes orders" on public.orders;
create policy "Admin deletes orders"
on public.orders
for delete
to authenticated
using (public.is_admin());

-- 4. Configuración editable de la tienda (WhatsApp, Yape, QR y envío)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  whatsapp_number text not null default '51983334986',
  yape_number text not null default '983334986',
  yape_holder text not null default 'El Ingenio del Valle Azul',
  yape_qr_image text,
  shipping_cost numeric(10,2) not null default 25,
  free_shipping_threshold numeric(10,2) not null default 700,
  updated_at timestamptz not null default now()
);

insert into public.store_settings (
  id,
  whatsapp_number,
  yape_number,
  yape_holder,
  yape_qr_image,
  shipping_cost,
  free_shipping_threshold
)
values (
  1,
  '51983334986',
  '983334986',
  'El Ingenio del Valle Azul',
  null,
  25,
  700
)
on conflict (id) do nothing;

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
before update on public.store_settings
for each row execute function public.set_updated_at();

alter table public.store_settings enable row level security;

drop policy if exists "Public reads store settings" on public.store_settings;
create policy "Public reads store settings"
on public.store_settings
for select
to anon, authenticated
using (true);

drop policy if exists "Admin inserts store settings" on public.store_settings;
create policy "Admin inserts store settings"
on public.store_settings
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "Admin updates store settings" on public.store_settings;
create policy "Admin updates store settings"
on public.store_settings
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 5. Bucket público de imágenes para productos y QR de Yape
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

drop policy if exists "Public views product images" on storage.objects;
create policy "Public views product images"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'product-images');

drop policy if exists "Admin uploads product images" on storage.objects;
create policy "Admin uploads product images"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin updates product images" on storage.objects;
create policy "Admin updates product images"
on storage.objects
for update
to authenticated
using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin deletes product images" on storage.objects;
create policy "Admin deletes product images"
on storage.objects
for delete
to authenticated
using (bucket_id = 'product-images' and public.is_admin());
