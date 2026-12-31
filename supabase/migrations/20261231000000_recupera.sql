-- Recupera: lojas, quem acessa cada uma, conexões com a Meta e filas de entrada e saída.
-- O navegador só enxerga as lojas de quem está logado. Conexões (tokens), eventos e envios são só do servidor.

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 80),
  estado jsonb not null check (jsonb_typeof(estado) = 'object'),
  versao int not null default 1, -- quem salva precisa ter lido a versão atual
  criada_em timestamptz not null default now(),
  salva_em timestamptz not null default now()
);

create table public.membros (
  loja_id uuid not null references public.lojas on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (loja_id, user_id)
);
create index on public.membros (user_id);

create table public.conexoes (
  loja_id uuid not null references public.lojas on delete cascade,
  canal text not null check (canal in ('whatsapp', 'instagram')),
  id_externo text not null, -- phone_number_id ou id da conta do Instagram
  token text not null,
  extra jsonb not null default '{}', -- whatsapp: waba, dataset
  renovado_em timestamptz not null default now(), -- o token do Instagram vence em 60 dias
  primary key (loja_id, canal),
  unique (canal, id_externo)
);

create table public.eventos (
  id text primary key, -- id da Meta: o mesmo aviso repetido entra uma vez só
  ordem bigint generated always as identity,
  loja_id uuid not null references public.lojas on delete cascade,
  corpo jsonb not null,
  recebido_em timestamptz not null default now(),
  processado_em timestamptz,
  tentativas int not null default 0,
  erro text
);
create index on public.eventos (loja_id, ordem) where processado_em is null;

create table public.envios (
  loja_id uuid not null references public.lojas on delete cascade,
  mensagem_id text not null,
  situacao text not null default 'enviando' check (situacao in ('enviando', 'ok', 'erro')),
  id_externo text,
  erro text,
  em timestamptz not null default now(),
  primary key (loja_id, mensagem_id) -- impede mandar a mesma mensagem duas vezes
);
create index on public.envios (id_externo);

alter table public.lojas enable row level security;
alter table public.membros enable row level security;
alter table public.conexoes enable row level security;
alter table public.eventos enable row level security;
alter table public.envios enable row level security;

revoke all on public.lojas, public.membros, public.conexoes, public.eventos, public.envios from anon, authenticated;
grant select on public.lojas, public.membros to authenticated;
grant all on public.lojas, public.membros, public.conexoes, public.eventos, public.envios to service_role;

create policy "cada um ve seus acessos" on public.membros for select to authenticated
  using (user_id = (select auth.uid()));
create policy "membro ve a loja" on public.lojas for select to authenticated
  using (exists (select 1 from public.membros m where m.loja_id = id and m.user_id = (select auth.uid())));

-- Cria a loja e já dá acesso a quem criou.
create function public.criar_loja(p_nome text, p_estado jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if (select count(*) from public.membros where user_id = auth.uid()) >= 50 then raise exception 'Limite de lojas atingido.'; end if;
  insert into public.lojas (nome, estado) values (p_nome, p_estado) returning id into v;
  insert into public.membros (loja_id, user_id) values (v, auth.uid());
  return v;
end $$;

-- Salva se ninguém salvou antes. Devolve a nova versão, ou null se a tela estava desatualizada.
create function public.salvar_loja(p_loja uuid, p_versao int, p_estado jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if not exists (select 1 from public.membros where loja_id = p_loja and user_id = auth.uid()) then
    raise exception 'Sem acesso a esta loja.' using errcode = '42501';
  end if;
  update public.lojas set estado = p_estado, versao = versao + 1, salva_em = now(),
    nome = coalesce(nullif(left(p_estado #>> '{empresa,nome}', 80), ''), nome)
    where id = p_loja and versao = p_versao returning versao into v;
  return v;
end $$;

-- Usada pelo servidor: salva e marca o evento como processado na mesma transação.
create function public.salvar_loja_servidor(p_loja uuid, p_versao int, p_estado jsonb, p_evento text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if p_evento is not null then
    -- Trava o evento: se outra execução já processou, não aplica de novo.
    perform 1 from public.eventos where id = p_evento and processado_em is null for update;
    if not found then return -1; end if;
  end if;
  update public.lojas set estado = p_estado, versao = versao + 1, salva_em = now()
    where id = p_loja and versao = p_versao returning versao into v;
  if v is not null and p_evento is not null then
    update public.eventos set processado_em = now(), erro = null where id = p_evento;
  end if;
  return v;
end $$;

-- Equipe da loja, com e-mail. Só o servidor lê os e-mails das contas.
create function public.equipe(p_loja uuid) returns table (id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text from public.membros m join auth.users u on u.id = m.user_id where m.loja_id = p_loja order by u.created_at
$$;
create function public.conta_por_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1
$$;
-- Tira alguém da equipe, menos a última pessoa. A trava na loja evita duas saídas ao mesmo tempo.
create function public.tirar_membro(p_loja uuid, p_pessoa uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.lojas where id = p_loja for update;
  if (select count(*) from public.membros where loja_id = p_loja) < 2 then return false; end if;
  delete from public.membros where loja_id = p_loja and user_id = p_pessoa;
  return true;
end $$;
revoke all on function public.equipe(uuid), public.conta_por_email(text), public.tirar_membro(uuid, uuid) from public, anon, authenticated;
grant execute on function public.equipe(uuid), public.conta_por_email(text), public.tirar_membro(uuid, uuid) to service_role;

revoke all on function public.criar_loja(text, jsonb), public.salvar_loja(uuid, int, jsonb), public.salvar_loja_servidor(uuid, int, jsonb, text) from public, anon, authenticated;
grant execute on function public.criar_loja(text, jsonb), public.salvar_loja(uuid, int, jsonb) to authenticated;
grant execute on function public.salvar_loja_servidor(uuid, int, jsonb, text) to service_role;
