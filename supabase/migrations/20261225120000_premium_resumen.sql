-- El acceso premium se concede o revoca en el backend mediante public.permisos.
comment on column public.permisos.premium is
    'Acceso premium administrado en Supabase; nunca se modifica desde la app.';

create function public.resumen_premium(p_dias integer)
returns table (periodo date, categoria text, participaciones bigint)
language plpgsql stable security invoker set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
begin
    if usuario is null or not exists (
        select from public.permisos pm where pm.id = usuario and pm.premium
    ) then
        raise insufficient_privilege using message = 'El acceso premium no está habilitado.';
    end if;
    if p_dias is null or p_dias not in (30, 90, 365) then
        raise invalid_parameter_value using message = 'El período debe ser 30, 90 o 365 días.';
    end if;

    return query
    select date_trunc('month', a.registrada_en at time zone 'America/Santiago')::date,
           e.tipo,
           count(*)::bigint
    from public.asistencias a
    join public.inscripciones i on i.id = a.inscripcion_id
    join public.eventos e on e.id = i.evento_id
    where i.estudiante_id = usuario
      and a.registrada_en >= now() - make_interval(days => p_dias)
      and a.registrada_en <= now()
      and e.tipo is not null
    group by 1, 2
    order by 1 desc, 2;
end;
$$;

revoke all on function public.resumen_premium(integer) from public, anon, authenticated, service_role;
grant execute on function public.resumen_premium(integer) to authenticated;
