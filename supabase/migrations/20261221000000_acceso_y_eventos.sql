create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

create table public.perfiles (
    id uuid primary key references auth.users (id) on delete cascade,
    nombre text not null check (nombre ~ '[^[:space:]]'),
    preferencias jsonb not null default '{}'::jsonb check (jsonb_typeof(preferencias) = 'object')
);

create table public.permisos (
    id uuid primary key references auth.users (id) on delete cascade,
    organizador boolean not null default false,
    premium boolean not null default false
);

-- Solo el alta en Auth crea las dos filas. Los metadatos no autorizan acciones.
create function private.alta_estudiante()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
    nombre text;
begin
    if jsonb_typeof(new.raw_user_meta_data -> 'nombre') = 'string' then
        nombre := regexp_replace(new.raw_user_meta_data ->> 'nombre', '^[[:space:]]+|[[:space:]]+$', '', 'g');
    end if;
    insert into public.perfiles (id, nombre) values (new.id, coalesce(nullif(nombre, ''), 'Estudiante'));
    insert into public.permisos (id) values (new.id);
    return new;
end;
$$;
revoke all on function private.alta_estudiante() from public, anon, authenticated, service_role;

create trigger alta_estudiante after insert on auth.users
for each row execute function private.alta_estudiante();

create table public.eventos (
    id uuid primary key default gen_random_uuid(),
    organizador_id uuid not null default auth.uid() references public.perfiles (id),
    titulo text not null check (titulo ~ '[^[:space:]]'),
    tipo text check (tipo in ('taller', 'charla', 'otra')),
    descripcion text,
    inicio timestamptz check (isfinite(inicio)),
    fin timestamptz check (isfinite(fin)),
    zona text not null default 'America/Santiago' check (zona = 'America/Santiago'),
    sede text,
    lugar text,
    aforo integer check (aforo > 0),
    estado text not null default 'borrador' check (estado in ('borrador', 'publicado', 'cancelado')),
    motivo_cancelacion text,
    version integer not null default 1,
    actualizado_en timestamptz not null default now(),
    constraint fechas_ordenadas check (inicio < fin),
    constraint ficha_completa check (
        estado = 'borrador' or (
            titulo !~ '^[[:space:]]|[[:space:]]$'
            and tipo is not null
            and descripcion is not null and descripcion ~ '[^[:space:]]'
            and inicio is not null and fin is not null
            and sede is not null and sede ~ '[^[:space:]]'
            and lugar is not null and lugar ~ '[^[:space:]]'
            and aforo is not null
        )
    ),
    constraint motivo_solo_al_cancelar check (
        case when estado = 'cancelado' then motivo_cancelacion is not null and motivo_cancelacion ~ '[^[:space:]]'
             else motivo_cancelacion is null end
    )
);

create index eventos_titular on public.eventos (organizador_id);
create index eventos_catalogo on public.eventos (inicio, id) where estado = 'publicado';

-- El reloj se lee al modificar la fila; no al comenzar la transacción.
create function private.actualizar_evento()
returns trigger
language plpgsql set search_path = ''
as $$
declare
    ahora timestamptz := clock_timestamp();
begin
    if old.estado = 'cancelado' or (old.estado = 'publicado' and ahora >= old.fin) then
        raise check_violation using message = 'No se puede modificar una actividad cancelada o finalizada.';
    end if;

    if new.estado = 'cancelado' then
        if old.estado <> 'publicado' then
            raise check_violation using message = 'Solo se puede cancelar una actividad publicada.';
        end if;
        if (new.titulo, new.tipo, new.descripcion, new.inicio, new.fin, new.zona, new.sede, new.lugar, new.aforo)
           is distinct from
           (old.titulo, old.tipo, old.descripcion, old.inicio, old.fin, old.zona, old.sede, old.lugar, old.aforo) then
            raise check_violation using message = 'Al cancelar solo se permite indicar el motivo.';
        end if;
    else
        if old.estado = 'publicado' and new.estado <> 'publicado' then
            raise check_violation using message = 'Una publicación no puede volver a borrador.';
        end if;
        if (old.estado = 'publicado' and old.inicio <= ahora + interval '30 minutes')
            or (new.estado = 'publicado' and new.inicio <= ahora + interval '30 minutes') then
            raise check_violation using message = 'Se requiere más de media hora hasta el inicio para publicar o editar.';
        end if;
    end if;

    new.version := old.version + 1;
    new.actualizado_en := ahora;
    return new;
end;
$$;
revoke all on function private.actualizar_evento() from public, anon, authenticated, service_role;

create trigger actualizar_evento before update on public.eventos
for each row execute function private.actualizar_evento();

alter table public.perfiles enable row level security;
alter table public.permisos enable row level security;
alter table public.eventos enable row level security;

revoke all on public.perfiles, public.permisos, public.eventos from public, anon, authenticated, service_role;
grant usage on schema public to authenticated;
grant select on public.perfiles, public.permisos, public.eventos to authenticated;
grant update (nombre, preferencias) on public.perfiles to authenticated;
grant insert (id, titulo, tipo, descripcion, inicio, fin, zona, sede, lugar, aforo, estado),
      update (titulo, tipo, descripcion, inicio, fin, zona, sede, lugar, aforo, estado, motivo_cancelacion),
      delete on public.eventos to authenticated;

create policy leer_perfil on public.perfiles for select to authenticated
    using (id = (select auth.uid()));
create policy editar_perfil on public.perfiles for update to authenticated
    using (id = (select auth.uid()));
create policy leer_permisos on public.permisos for select to authenticated
    using (id = (select auth.uid()));

create policy leer_evento on public.eventos for select to authenticated
    using (estado = 'publicado' or organizador_id = (select auth.uid()));
create policy crear_borrador on public.eventos for insert to authenticated
    with check (
        estado = 'borrador' and organizador_id = (select auth.uid())
        and (select organizador from public.permisos where id = (select auth.uid()))
    );
create policy editar_evento on public.eventos for update to authenticated
    using (
        organizador_id = (select auth.uid())
        and (select organizador from public.permisos where id = (select auth.uid()))
    );
create policy borrar_borrador on public.eventos for delete to authenticated
    using (
        estado = 'borrador' and organizador_id = (select auth.uid())
        and (select organizador from public.permisos where id = (select auth.uid()))
    );

-- Campo calculado de PostgREST, no RPC. La fila recibida podría ser artificial:
-- comprobar titular y visibilidad con los datos guardados antes de leer el perfil.
create function public.nombre_organizador(public.eventos)
returns text
language sql stable security definer set search_path = ''
as $$
    select p.nombre
    from public.eventos e join public.perfiles p on p.id = e.organizador_id
    where e.id = ($1).id and e.organizador_id = ($1).organizador_id
      and auth.uid() is not null and (e.estado = 'publicado' or e.organizador_id = auth.uid());
$$;
revoke all on function public.nombre_organizador(public.eventos) from public, anon, authenticated, service_role;
grant execute on function public.nombre_organizador(public.eventos) to authenticated;
