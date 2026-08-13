-- Tabela principal: cada linha é um acesso de cliente gerado pela consultora
create table clients (
  code text primary key,                 -- código de 6 letras, ex: A3F9K2
  client_name text not null,
  created_at timestamptz not null default now(),
  imposto numeric not null default 0,
  ads_on boolean not null default false,
  roas numeric not null default 0
);

-- Um produto (agrupador de variações) dentro de um cliente
create table products (
  id uuid primary key default gen_random_uuid(),
  client_code text not null references clients(code) on delete cascade,
  shopee_id text not null,               -- ID do Produto na Shopee
  name text not null,
  meta_type text not null default 'VENDA',   -- 'VENDA' (margem %) ou 'LUCRO' (fixo R$)
  meta_value numeric not null default 20
);

-- Cada variação (cor/tamanho) de um produto
create table variations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  var_id text,
  var_name text,
  sku text,
  preco_atual numeric not null default 0,
  custo numeric not null default 0,
  outros numeric not null default 0,
  status text not null default 'pendente',   -- 'pendente' ou 'confirmado'
  confirmed_at timestamptz
);

-- Segurança: qualquer pessoa com a "anon key" pode ler/escrever
-- (o código de 6 letras já funciona como a trava de acesso, como conversamos)
alter table clients enable row level security;
alter table products enable row level security;
alter table variations enable row level security;

create policy "allow all on clients" on clients for all using (true) with check (true);
create policy "allow all on products" on products for all using (true) with check (true);
create policy "allow all on variations" on variations for all using (true) with check (true);
