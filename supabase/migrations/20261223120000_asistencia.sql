-- El código AGU1 solo vive en private; inscripciones sigue siendo la fuente de identidad.
create table private.credenciales_asistencia (
    token uuid primary key default gen_random_uuid(),
    inscripcion_id uuid not null references public.inscripciones (id) on delete cascade,
    emitida_en timestamptz not null,
    revocada_en timestamptz
);
create unique index credencial_asistencia_activa
    on private.credenciales_asistencia (inscripcion_id) where revocada_en is null;

create table public.asistencias (
    inscripcion_id uuid primary key references public.inscripciones (id) on delete cascade,
    marcada_por uuid not null references public.perfiles (id),
    nombre text not null,
    registrada_en timestamptz not null check (isfinite(registrada_en)),
    metodo text not null check (metodo in ('qr', 'manual'))
);
create index inscripciones_confirmadas_por_evento
    on public.inscripciones (evento_id, id) where estado = 'confirmada';

revoke all on private.credenciales_asistencia from public, anon, authenticated, service_role;
revoke all on public.asistencias from public, anon, authenticated, service_role;
alter table public.asistencias enable row level security;
grant select on public.asistencias to authenticated;
create policy leer_asistencia_propia on public.asistencias for select to authenticated
    using (exists (
        select from public.inscripciones i
        where i.id = inscripcion_id and i.estudiante_id = (select auth.uid())
    ));

-- Una credencial no sobrevive a una baja ni a un cambio de identidad o evento.
create function private.revocar_credenciales_inscripcion()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    if old.estado = 'confirmada' and (
        new.estado <> 'confirmada'
        or new.evento_id is distinct from old.evento_id
        or new.estudiante_id is distinct from old.estudiante_id
    ) then
        update private.credenciales_asistencia c
        set revocada_en = private.ahora()
        where c.inscripcion_id = old.id and c.revocada_en is null;
    end if;
    return null;
end;
$$;
revoke all on function private.revocar_credenciales_inscripcion() from public, anon, authenticated, service_role;
create trigger revocar_credenciales_al_cambiar_inscripcion
    after update of estado, evento_id, estudiante_id on public.inscripciones
    for each row execute function private.revocar_credenciales_inscripcion();

-- También revocar por cancelación aunque una inscripción no llegara a transicionar.
create function private.revocar_credenciales_evento_cancelado()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    update private.credenciales_asistencia c
    set revocada_en = private.ahora()
    from public.inscripciones i
    where i.evento_id = new.id and i.id = c.inscripcion_id and c.revocada_en is null;
    return null;
end;
$$;
revoke all on function private.revocar_credenciales_evento_cancelado() from public, anon, authenticated, service_role;
create trigger revocar_credenciales_al_cancelar_evento
    after update of estado on public.eventos
    for each row when (old.estado is distinct from new.estado and new.estado = 'cancelado')
    execute function private.revocar_credenciales_evento_cancelado();

create function public.mi_credencial(p_evento uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    e public.eventos;
    i public.inscripciones;
    c private.credenciales_asistencia;
    a public.asistencias;
    instante timestamptz;
    hay_asistencia boolean;
begin
    select * into e from public.eventos ev where ev.id = p_evento for no key update;
    if not found then raise insufficient_privilege; end if;
    instante := private.ahora();

    if usuario is null or e.estado <> 'publicado' or instante >= e.fin then
        raise insufficient_privilege;
    end if;
    select * into i from public.inscripciones ins
    where ins.evento_id = e.id and ins.estudiante_id = usuario and ins.estado = 'confirmada'
    for update;
    if not found then raise insufficient_privilege; end if;

    select * into a from public.asistencias asist where asist.inscripcion_id = i.id;
    hay_asistencia := found;
    if not hay_asistencia then
        select * into c from private.credenciales_asistencia cred
        where cred.inscripcion_id = i.id and cred.revocada_en is null;
        if not found then
            insert into private.credenciales_asistencia (inscripcion_id, emitida_en)
            values (i.id, instante) returning * into c;
        end if;
    end if;
    return jsonb_build_object(
        'evento_id', e.id,
        'codigo', case when hay_asistencia then null else 'AGU1:' || c.token::text end,
        'valida_desde', e.inicio - interval '30 minutes',
        'vence', e.fin,
        'ahora', instante,
        'asistencia', case when hay_asistencia then jsonb_build_object(
            'registrada_en', a.registrada_en, 'metodo', a.metodo
        ) else null end,
        'resultado', case when hay_asistencia then 'ya_registrada' else 'disponible' end
    );
end;
$$;
revoke all on function public.mi_credencial(uuid) from public, anon, authenticated, service_role;
grant execute on function public.mi_credencial(uuid) to authenticated;

create function public.lista_asistencia(
    p_evento uuid,
    p_busqueda text default '',
    p_limite integer default 50,
    p_offset integer default 0
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    e public.eventos;
    instante timestamptz;
    busqueda text := regexp_replace(coalesce(p_busqueda, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
    filas jsonb;
    mas boolean;
begin
    select * into e from public.eventos ev where ev.id = p_evento for no key update;
    if not found then raise insufficient_privilege; end if;
    instante := private.ahora();

    if usuario is null or e.organizador_id <> usuario or not exists (
        select from public.permisos pm where pm.id = usuario and pm.organizador
    ) then
        raise insufficient_privilege;
    end if;
    if e.estado <> 'publicado' or instante < e.inicio - interval '30 minutes' or instante >= e.fin then
        raise insufficient_privilege;
    end if;
    if p_limite is null or p_limite < 1 or p_limite > 100
        or p_offset is null or p_offset < 0 or char_length(busqueda) > 80 then
        raise invalid_parameter_value using message = 'Parámetros de asistencia inválidos.';
    end if;

    with pagina as (
        select i.id as inscripcion_id, coalesce(a.nombre, p.nombre) as nombre, a.registrada_en, a.metodo
        from public.inscripciones i
        join public.perfiles p on p.id = i.estudiante_id
        left join public.asistencias a on a.inscripcion_id = i.id
        where i.evento_id = e.id and i.estado = 'confirmada'
          and (busqueda = '' or strpos(lower(coalesce(a.nombre, p.nombre)), lower(busqueda)) > 0)
        order by lower(coalesce(a.nombre, p.nombre)), i.id
        limit p_limite + 1 offset p_offset
    ), numeradas as (
        select row_number() over (order by lower(pagina.nombre), pagina.inscripcion_id) as numero, pagina.*
        from pagina
    )
    select coalesce(jsonb_agg(jsonb_build_object(
                   'inscripcion_id', n.inscripcion_id,
                   'nombre', n.nombre,
                   'registrada_en', n.registrada_en,
                   'metodo', n.metodo
               ) order by n.numero) filter (where n.numero <= p_limite), '[]'::jsonb),
           coalesce(bool_or(n.numero > p_limite), false)
    into filas, mas
    from numeradas n;

    return jsonb_build_object(
        'evento_id', e.id,
        'ahora', instante,
        'inicio', e.inicio,
        'fin', e.fin,
        'filas', filas,
        'mas', mas
    );
end;
$$;
revoke all on function public.lista_asistencia(uuid, text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.lista_asistencia(uuid, text, integer, integer) to authenticated;

create function public.registrar_asistencia(
    p_evento uuid,
    p_metodo text,
    p_codigo text,
    p_inscripcion uuid
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    e public.eventos;
    i public.inscripciones;
    a public.asistencias;
    token_id uuid;
    instante timestamptz;
    resultado text;
    inscripcion_resultado uuid;
    nombre_resultado text;
    registrada_resultado timestamptz;
    metodo_resultado text := p_metodo;
    insertadas integer;
begin
    -- El evento serializa validaciones y escrituras de QR y de lista manual.
    select * into e from public.eventos ev where ev.id = p_evento for no key update;
    if not found or usuario is null then raise insufficient_privilege; end if;
    instante := private.ahora();
    if e.organizador_id <> usuario or not exists (
        select from public.permisos pm where pm.id = usuario and pm.organizador
    ) then
        raise insufficient_privilege;
    end if;
    if p_metodo is null or p_metodo not in ('qr', 'manual') then
        raise invalid_parameter_value using message = 'Método de asistencia inválido.';
    end if;
    if e.estado <> 'publicado' or instante < e.inicio - interval '30 minutes' or instante >= e.fin then
        return jsonb_build_object(
            'evento_id', e.id, 'inscripcion_id', null, 'nombre', null,
            'resultado', 'control_cerrado', 'metodo', p_metodo,
            'registrada_en', null, 'ahora', instante
        );
    end if;

    if p_metodo = 'qr' then
        if p_inscripcion is not null or p_codigo is null
            or p_codigo !~ '^AGU1:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
            resultado := 'codigo_invalido';
        else
            token_id := substring(p_codigo from 6)::uuid;
            select ins.* into i
            from private.credenciales_asistencia c
            join public.inscripciones ins on ins.id = c.inscripcion_id
            where c.token = token_id and c.revocada_en is null
              and ins.evento_id = e.id and ins.estado = 'confirmada'
            for update of ins;
            if not found then resultado := 'codigo_invalido'; end if;
        end if;
    else
        if p_codigo is not null or p_inscripcion is null then
            resultado := 'inscripcion_invalida';
        else
            select * into i from public.inscripciones ins
            where ins.id = p_inscripcion and ins.evento_id = e.id and ins.estado = 'confirmada'
            for update;
            if not found then resultado := 'inscripcion_invalida'; end if;
        end if;
    end if;

    if resultado is not null then
        return jsonb_build_object(
            'evento_id', e.id, 'inscripcion_id', null, 'nombre', null,
            'resultado', resultado, 'metodo', p_metodo,
            'registrada_en', null, 'ahora', instante
        );
    end if;

    select * into a from public.asistencias asist where asist.inscripcion_id = i.id;
    if found then
        resultado := 'ya_registrada';
        inscripcion_resultado := i.id;
        nombre_resultado := a.nombre;
        registrada_resultado := a.registrada_en;
        metodo_resultado := a.metodo;
    else
        insert into public.asistencias (inscripcion_id, marcada_por, nombre, registrada_en, metodo)
        values (i.id, usuario, (select p.nombre from public.perfiles p where p.id = i.estudiante_id), instante, p_metodo)
        on conflict (inscripcion_id) do nothing;
        get diagnostics insertadas = row_count;
        select * into strict a from public.asistencias asist where asist.inscripcion_id = i.id;
        resultado := case when insertadas = 1 then 'registrada' else 'ya_registrada' end;
        inscripcion_resultado := i.id;
        nombre_resultado := a.nombre;
        registrada_resultado := a.registrada_en;
        metodo_resultado := a.metodo;
    end if;
    return jsonb_build_object(
        'evento_id', e.id,
        'inscripcion_id', inscripcion_resultado,
        'nombre', nombre_resultado,
        'resultado', resultado,
        'metodo', metodo_resultado,
        'registrada_en', registrada_resultado,
        'ahora', instante
    );
end;
$$;
revoke all on function public.registrar_asistencia(uuid, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.registrar_asistencia(uuid, text, text, uuid) to authenticated;
