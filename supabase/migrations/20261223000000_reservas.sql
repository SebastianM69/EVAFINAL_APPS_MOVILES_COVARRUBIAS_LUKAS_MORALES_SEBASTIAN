-- Una fila de evento es el punto de serialización tanto para PATCH como para las RPC.
create sequence private.turnos;
create table public.inscripciones (
    id uuid primary key default gen_random_uuid(),
    evento_id uuid not null references public.eventos on delete cascade,
    estudiante_id uuid not null references public.perfiles,
    estado text not null check (estado in ('confirmada','espera','oferta','retirada','rechazada','vencida','cerrada','cancelada')),
    turno bigint not null,
    inscrita_en timestamptz not null,
    actualizada_en timestamptz not null,
    unique (evento_id, estudiante_id)
);
create index agenda_personal on public.inscripciones (estudiante_id, evento_id);
create index fila_evento on public.inscripciones (evento_id, turno) where estado = 'espera';

create table private.ofertas (
    id uuid primary key default gen_random_uuid(),
    inscripcion_id uuid not null references public.inscripciones on delete cascade,
    emitida_en timestamptz not null,
    vence timestamptz not null check (vence > emitida_en and vence <= emitida_en + interval '1 hour'),
    estado text not null default 'pendiente' check (estado in ('pendiente','aceptada','rechazada','vencida','cancelada'))
);
create unique index oferta_activa on private.ofertas (inscripcion_id) where estado = 'pendiente';
create index oferta_por_vencer on private.ofertas (vence) where estado = 'pendiente';
create table private.avisos (
    oferta_id uuid primary key references private.ofertas on delete cascade,
    estado text not null default 'pendiente' check (estado in ('pendiente','enviado','descartado','fallido')),
    intentos integer not null default 0,
    proximo_intento timestamptz not null default now(),
    enviado_en timestamptz
);
create index correos_pendientes on private.avisos (proximo_intento) where estado = 'pendiente';

create table private.operaciones (
    actor uuid not null references public.perfiles,
    operacion uuid not null,
    evento_id uuid not null references public.eventos on delete cascade,
    accion text not null,
    oferta_id uuid,
    resultado text,
    primary key (actor, operacion)
);
revoke all on private.operaciones, private.ofertas, private.avisos, public.inscripciones from public, anon, authenticated, service_role;
revoke all on sequence private.turnos from public, anon, authenticated, service_role;
alter table public.inscripciones enable row level security;
grant select on public.inscripciones to authenticated;
create policy mi_inscripcion on public.inscripciones for select to authenticated
    using (estudiante_id = (select auth.uid()));
create policy cancelaciones_propias on public.eventos for select to authenticated
    using (estado = 'cancelado' and id in (select evento_id from public.inscripciones where estudiante_id = (select auth.uid())));

-- La identidad de una fila compuesta enviada por un cliente no prueba su visibilidad.
create or replace function public.nombre_organizador(public.eventos)
returns text language sql stable security definer set search_path = '' as $$
    select p.nombre from public.eventos e join public.perfiles p on p.id = e.organizador_id
    where e.id = ($1).id and e.organizador_id = ($1).organizador_id and auth.uid() is not null
      and (e.estado = 'publicado' or e.organizador_id = auth.uid() or (e.estado = 'cancelado' and exists (
        select from public.inscripciones i where i.evento_id = e.id and i.estudiante_id = auth.uid())));
$$;

create function private.ahora() returns timestamptz language sql volatile set search_path = '' as $$
    select clock_timestamp();
$$;

-- Proyección del catálogo sin escrituras. Si el cron aún no procesó un vencimiento,
-- primero se descuenta la fila a la que corresponde la vacante.
create function public.cupos_libres(public.eventos)
returns integer language sql stable security definer set search_path = '' as $$
    select case when e.estado = 'borrador' then null
        when e.estado = 'cancelado' or e.inicio <= statement_timestamp() + interval '30 minutes' then 0
        else greatest(0, e.aforo - (select count(*) from public.inscripciones i
            left join private.ofertas o on o.inscripcion_id = i.id and o.estado = 'pendiente'
            where i.evento_id = e.id and (i.estado in ('confirmada','espera') or o.vence > statement_timestamp())))::integer end
    from public.eventos e where e.id = ($1).id and auth.uid() is not null
      and (e.estado = 'publicado' or e.organizador_id = auth.uid());
$$;

create function private.descartar_aviso() returns trigger language plpgsql set search_path = '' as $$
begin
    update private.avisos set estado = 'descartado' where oferta_id = new.id and estado = 'pendiente';
    return null;
end;
$$;
create trigger fin_aviso after update of estado on private.ofertas
for each row when (old.estado = 'pendiente' and new.estado <> 'pendiente') execute function private.descartar_aviso();

-- Se llama con el evento bloqueado. La expiración se confirma incluso si la respuesta
-- que motivó la revisión llegó tarde. Una cancelación nunca promueve otro turno.
create function private.atender(e public.eventos, instante timestamptz)
returns integer language plpgsql set search_path = '' as $$
declare
    cierre timestamptz := e.inicio - interval '30 minutes';
    libres integer;
    asignadas integer;
begin
    if e.estado = 'cancelado' then
        update private.ofertas o set estado = 'cancelada' from public.inscripciones i
        where i.evento_id = e.id and o.inscripcion_id = i.id and o.estado = 'pendiente';
        update public.inscripciones set estado = 'cancelada', actualizada_en = instante
        where evento_id = e.id and estado <> 'cancelada';
        return 0;
    end if;

    with vencidas as (
        update private.ofertas o set estado = 'vencida' from public.inscripciones i
        where i.evento_id = e.id and o.inscripcion_id = i.id and o.estado = 'pendiente' and o.vence <= instante
        returning o.inscripcion_id, o.vence
    )
    update public.inscripciones i set estado = case when v.vence = cierre then 'cerrada' else 'vencida' end,
        actualizada_en = instante from vencidas v where i.id = v.inscripcion_id;
    if instante >= cierre then
        update public.inscripciones set estado = 'cerrada', actualizada_en = instante
        where evento_id = e.id and estado = 'espera';
        return 0;
    end if;

    select e.aforo - count(*) into libres from public.inscripciones
    where evento_id = e.id and estado in ('confirmada','oferta');
    if libres < 0 then
        raise check_violation using message = 'El aforo no cubre las inscripciones y ofertas vigentes.', detail = 'aforo_ocupado';
    end if;
    if libres = 0 then return 0; end if;

    with primeros as (
        update public.inscripciones set estado = 'oferta', actualizada_en = instante
        where id in (select id from public.inscripciones where evento_id = e.id and estado = 'espera'
                     order by turno limit libres)
        returning id
    ), nuevas as (
        insert into private.ofertas (inscripcion_id, emitida_en, vence)
        select id, instante, least(instante + interval '1 hour', cierre) from primeros returning id
    )
    insert into private.avisos (oferta_id) select id from nuevas;
    get diagnostics asignadas = row_count;
    return libres - asignadas;
end;
$$;

create function private.cambio_evento() returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if new.estado = 'publicado' and new.inicio < old.inicio then
        update private.ofertas o set vence = new.inicio - interval '30 minutes' from public.inscripciones i
        where i.evento_id = new.id and i.id = o.inscripcion_id and o.estado = 'pendiente'
          and o.vence > new.inicio - interval '30 minutes';
    end if;
    perform private.atender(new, private.ahora());
    return null;
end;
$$;
create trigger revisar_aforo after update of inicio, aforo, estado on public.eventos
for each row when (old.estado = 'publicado') execute function private.cambio_evento();

-- Solo se permiten las operaciones de las funciones públicas de abajo. Las respuestas
-- siempre muestran la situación actual, incluso al reenviar un UUID ya procesado.
create function private.reserva(p_evento uuid, accion text, operacion_id uuid default null, oferta uuid default null)
returns jsonb language plpgsql set search_path = '' as $$
declare
    usuario uuid := auth.uid();
    e public.eventos;
    i public.inscripciones;
    anterior private.operaciones;
    activa private.ofertas;
    instante timestamptz;
    libres integer;
    posicion integer;
    respuesta text;
begin
    if not exists (select from public.perfiles where id = usuario) then raise insufficient_privilege; end if;
    select * into e from public.eventos ev where ev.id = p_evento and
        (ev.estado = 'publicado' or (ev.estado = 'cancelado' and (ev.organizador_id = usuario or exists (
          select from public.inscripciones where evento_id = ev.id and estudiante_id = usuario)))) for no key update;
    if not found then raise insufficient_privilege; end if;
    instante := private.ahora();
    libres := private.atender(e, instante);
    select * into i from public.inscripciones where evento_id = e.id and estudiante_id = usuario;

    if accion = 'consulta' then
        respuesta := 'consulta';
    else
        if accion is null or operacion_id is null or (accion in ('aceptar','rechazar') and oferta is null) then
            raise invalid_parameter_value;
        end if;
        insert into private.operaciones (actor, operacion, evento_id, accion, oferta_id)
        values (usuario, operacion_id, e.id, accion, oferta) on conflict do nothing;
        if not found then
            select * into strict anterior from private.operaciones where actor = usuario and operacion = operacion_id;
            if (anterior.evento_id, anterior.accion, anterior.oferta_id) is distinct from (e.id, accion, oferta) then
                raise invalid_parameter_value using message = 'La operación corresponde a otra solicitud.';
            end if;
            respuesta := anterior.resultado;
        end if;
    end if;

    if respuesta is null then
        if e.estado = 'cancelado' then respuesta := 'cancelado';
        elsif usuario = e.organizador_id then respuesta := 'propio';
        elsif instante >= e.inicio - interval '30 minutes' then respuesta := 'cerrado';
        elsif accion in ('inscribir','esperar') then
            if i.estado in ('confirmada','oferta','espera') then respuesta := i.estado;
            elsif libres = 0 and accion = 'inscribir' then respuesta := 'sin_cupos';
            else
                respuesta := case when libres > 0 then 'confirmada' else 'espera' end;
                insert into public.inscripciones (evento_id, estudiante_id, estado, turno, inscrita_en, actualizada_en)
                values (e.id, usuario, respuesta, nextval('private.turnos'), instante, instante)
                on conflict (evento_id, estudiante_id) do update set estado = excluded.estado, turno = excluded.turno,
                    inscrita_en = instante, actualizada_en = instante returning * into i;
                if respuesta = 'confirmada' then libres := libres - 1; end if;
            end if;
        elsif accion = 'retirar' then
            if i.estado in ('confirmada','espera') then
                respuesta := 'retirada';
                update public.inscripciones set estado = respuesta, actualizada_en = instante where id = i.id returning * into i;
                libres := private.atender(e, instante);
            else respuesta := coalesce(i.estado, 'sin_inscripcion');
            end if;
        else
            update private.ofertas set estado = case when accion = 'aceptar' then 'aceptada' else 'rechazada' end
            where inscripcion_id = i.id and id = oferta and estado = 'pendiente' and vence > instante;
            if found then
                respuesta := case when accion = 'aceptar' then 'confirmada' else 'rechazada' end;
                update public.inscripciones set estado = respuesta, actualizada_en = instante where id = i.id returning * into i;
                if accion = 'rechazar' then libres := private.atender(e, instante); end if;
            else respuesta := 'oferta_invalida';
            end if;
        end if;
        update private.operaciones set resultado = respuesta where actor = usuario and operacion = operacion_id;
    end if;
    if i.estado = 'espera' then
        select count(*) into posicion from public.inscripciones f
        where f.evento_id = e.id and f.estado = 'espera' and f.turno <= i.turno;
    elsif i.estado = 'oferta' then
        select * into strict activa from private.ofertas where inscripcion_id = i.id and estado = 'pendiente';
    end if;
    return jsonb_build_object('evento_id', e.id, 'aforo', e.aforo, 'libres', libres,
        'estado', coalesce(i.estado, 'sin_inscripcion'), 'posicion', posicion, 'oferta_id', activa.id,
        'vence', activa.vence, 'ahora', instante, 'cierre', e.inicio - interval '30 minutes', 'resultado', respuesta);
end;
$$;

create function public.disponibilidad_evento(p_evento uuid) returns jsonb
language sql security definer set search_path = '' as $$
    select private.reserva(p_evento, 'consulta');
$$;
create function public.inscribirme(p_evento uuid, p_espera boolean, p_operacion uuid) returns jsonb
language sql security definer set search_path = '' as $$
    select private.reserva(p_evento, case p_espera when true then 'esperar' when false then 'inscribir' end, p_operacion);
$$;
create function public.retirar_inscripcion(p_evento uuid, p_operacion uuid) returns jsonb
language sql security definer set search_path = '' as $$
    select private.reserva(p_evento, 'retirar', p_operacion);
$$;
create function public.responder_oferta(p_evento uuid, p_oferta uuid, p_aceptar boolean, p_operacion uuid) returns jsonb
language sql security definer set search_path = '' as $$
    select private.reserva(p_evento, case p_aceptar when true then 'aceptar' when false then 'rechazar' end, p_operacion, p_oferta);
$$;

-- Tomar los bloqueos en orden de evento, no en orden de llegada de cada cuenta.
create function public.mi_agenda() returns setof jsonb
language plpgsql security definer set search_path = '' as $$
declare
    actividad uuid;
    datos jsonb;
begin
    for actividad in select evento_id from public.inscripciones where estudiante_id = auth.uid() order by evento_id loop
        datos := private.reserva(actividad, 'consulta');
        return query select jsonb_build_object('evento', to_jsonb(e), 'reserva', datos) from public.eventos e where id = actividad;
    end loop;
end;
$$;

create function private.revisar_ofertas() returns void language plpgsql set search_path = '' as $$
declare
    e public.eventos;
    instante timestamptz := private.ahora();
begin
    for e in select ev.* from public.eventos ev where ev.estado = 'publicado' and exists (
        select from public.inscripciones i left join private.ofertas o on o.inscripcion_id = i.id and o.estado = 'pendiente'
        where i.evento_id = ev.id and (o.vence <= instante or (i.estado = 'espera' and ev.inicio <= instante + interval '30 minutes'))
    ) order by ev.id for no key update skip locked loop
        perform private.atender(e, private.ahora());
    end loop;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke all on function public.cupos_libres(public.eventos), public.disponibilidad_evento(uuid), public.mi_agenda(),
    public.inscribirme(uuid,boolean,uuid), public.retirar_inscripcion(uuid,uuid), public.responder_oferta(uuid,uuid,boolean,uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.cupos_libres(public.eventos), public.disponibilidad_evento(uuid), public.mi_agenda(),
    public.inscribirme(uuid,boolean,uuid), public.retirar_inscripcion(uuid,uuid), public.responder_oferta(uuid,uuid,boolean,uuid)
    to authenticated;

create extension if not exists pg_cron;
select cron.schedule('agenda-revisar-ofertas', '* * * * *', 'select private.revisar_ofertas()');
