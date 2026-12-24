begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
set local time zone 'America/Santiago';
select * from no_plan();

-- Todo el caso es sintético y el rollback restaura también el reloj privado.
create function pg_temp.hora(hora time) returns timestamptz language sql stable as $$
    select (current_date + 2 + hora) at time zone 'America/Santiago';
$$;
create temp table reloj (instante timestamptz not null) on commit drop;
insert into reloj values (pg_temp.hora('16:59:59'));
create or replace function private.ahora() returns timestamptz
language sql volatile set search_path = '' as $$
    select instante from pg_temp.reloj;
$$;
create function pg_temp.claims(claims jsonb) returns void language plpgsql volatile as $$
begin
    perform set_config('request.jwt.claims', claims::text, true);
    perform set_config('request.jwt.claim.sub', coalesce(claims ->> 'sub', ''), true);
end;
$$;
grant execute on function pg_temp.claims(jsonb) to anon, authenticated;
create temp table test_inscripciones (caso text primary key, id uuid not null) on commit drop;
create temp table codigos (caso text primary key, codigo text not null) on commit drop;
grant select on test_inscripciones to authenticated;
grant select, insert on codigos to authenticated;
grant execute on function pg_temp.hora(time) to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
    ('03000000-0000-4000-8000-000000000001', 'titular.h03@example.test', '{"nombre":"Titular H03"}'),
    ('03000000-0000-4000-8000-000000000002', 'otro.organizador.h03@example.test', '{"nombre":"Organizador Ajeno"}'),
    ('a3000000-0000-4000-8000-000000000001', 'ana.h03@example.test', '{"nombre":"Ana Contreras"}'),
    ('b3000000-0000-4000-8000-000000000001', 'bruno.h03@example.test', '{"nombre":"Bruno Silva"}'),
    ('c3000000-0000-4000-8000-000000000001', 'carla.h03@example.test', '{"nombre":"Carla Espera"}'),
    ('d3000000-0000-4000-8000-000000000001', 'diego.h03@example.test', '{"nombre":"Diego Soto"}'),
    ('e3000000-0000-4000-8000-000000000001', 'elena.h03@example.test', '{"nombre":"Elena Rojas"}');
update public.permisos set organizador = true where id in (
    '03000000-0000-4000-8000-000000000001',
    '03000000-0000-4000-8000-000000000002'
);

set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
insert into public.eventos (id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo) values
    ('43000000-0000-4000-8000-000000000001', 'Control principal', 'taller', 'Prueba de asistencia', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Campus', 'A-101', 2),
    ('43000000-0000-4000-8000-000000000002', 'Rotación de credencial', 'charla', 'Revocación y cancelación', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Campus', 'B-202', 1),
    ('43000000-0000-4000-8000-000000000003', 'Frontera de cierre', 'taller', 'Límite horario', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Campus', 'C-303', 2),
    ('43000000-0000-4000-8000-000000000004', 'Oferta sin aceptar', 'taller', 'QR de oferta inválido', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Campus', 'D-404', 1);
update public.eventos set estado = 'publicado' where id in (
    '43000000-0000-4000-8000-000000000001',
    '43000000-0000-4000-8000-000000000002',
    '43000000-0000-4000-8000-000000000003',
    '43000000-0000-4000-8000-000000000004'
);

select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000001', false, '53000000-0000-4000-8000-000000000001')->>'estado', 'confirmada', 'P02: Ana queda confirmada en el control principal');
select is(public.inscribirme('43000000-0000-4000-8000-000000000002', false, '53000000-0000-4000-8000-000000000002')->>'estado', 'confirmada', 'P02: Ana queda confirmada en el evento de rotación');
select pg_temp.claims('{"sub":"d3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000003', false, '53000000-0000-4000-8000-000000000003')->>'estado', 'confirmada', 'P02: Diego queda confirmado antes del cierre');
select pg_temp.claims('{"sub":"b3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000001', false, '53000000-0000-4000-8000-000000000004')->>'estado', 'confirmada', 'P02: Bruno queda confirmado en el control principal');
select pg_temp.claims('{"sub":"c3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000001', true, '53000000-0000-4000-8000-000000000005')->>'estado', 'espera', 'P19: Carla queda en espera y no es asistente confirmado');
select pg_temp.claims('{"sub":"b3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000004', false, '53000000-0000-4000-8000-000000000009')->>'estado', 'confirmada', 'P02: Bruno ocupa el cupo previo a la oferta de Carla');
select pg_temp.claims('{"sub":"c3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000004', true, '53000000-0000-4000-8000-000000000010')->>'estado', 'espera', 'P19: Carla queda esperando una oferta');
select pg_temp.claims('{"sub":"e3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000003', false, '53000000-0000-4000-8000-000000000006')->>'estado', 'confirmada', 'P02: Elena queda confirmada para probar el cierre');

reset role;
insert into test_inscripciones (caso, id)
select caso, i.id
from (values
    ('ana_principal', '43000000-0000-4000-8000-000000000001'::uuid, 'a3000000-0000-4000-8000-000000000001'::uuid),
    ('bruno_principal', '43000000-0000-4000-8000-000000000001'::uuid, 'b3000000-0000-4000-8000-000000000001'::uuid),
    ('carla_principal', '43000000-0000-4000-8000-000000000001'::uuid, 'c3000000-0000-4000-8000-000000000001'::uuid),
    ('ana_rotacion', '43000000-0000-4000-8000-000000000002'::uuid, 'a3000000-0000-4000-8000-000000000001'::uuid),
    ('bruno_oferta', '43000000-0000-4000-8000-000000000004'::uuid, 'b3000000-0000-4000-8000-000000000001'::uuid),
    ('carla_oferta', '43000000-0000-4000-8000-000000000004'::uuid, 'c3000000-0000-4000-8000-000000000001'::uuid),
    ('diego_cierre', '43000000-0000-4000-8000-000000000003'::uuid, 'd3000000-0000-4000-8000-000000000001'::uuid),
    ('elena_cierre', '43000000-0000-4000-8000-000000000003'::uuid, 'e3000000-0000-4000-8000-000000000001'::uuid)
) as casos(caso, evento_id, estudiante_id)
join public.inscripciones i using (evento_id, estudiante_id);

set local role authenticated;
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
insert into codigos (caso, codigo) values
    ('ana_principal', public.mi_credencial('43000000-0000-4000-8000-000000000001')->>'codigo'),
    ('ana_rotacion_vieja', public.mi_credencial('43000000-0000-4000-8000-000000000002')->>'codigo');
select ok((select codigo ~ '^AGU1:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' from codigos where caso = 'ana_principal'), 'P22: el QR es una referencia AGU1 opaca');
with credencial as (
    select public.mi_credencial('43000000-0000-4000-8000-000000000001') as r
)
select ok(
    (r ?& array['evento_id','codigo','valida_desde','vence','ahora','asistencia','resultado'])
    and r->>'evento_id' = '43000000-0000-4000-8000-000000000001'
    and r->>'codigo' = (select codigo from codigos where caso = 'ana_principal')
    and (r->>'valida_desde')::timestamptz = pg_temp.hora('17:30')
    and (r->>'vence')::timestamptz = pg_temp.hora('19:30')
    and r->'asistencia' = 'null'::jsonb and r->>'resultado' = 'disponible',
    'P22/P21: la credencial pertenece a Ana, se recupera estable y declara la ventana del servidor'
) from credencial;
select pg_temp.claims('{"sub":"c3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select throws_ok($$select public.mi_credencial('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: una persona sin inscripción confirmada no obtiene QR');

select pg_temp.claims('{"sub":"b3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(auth.uid(), 'b3000000-0000-4000-8000-000000000001'::uuid, 'P15: el uid coincide con la sesión de Bruno');
select is((select i.estado from public.inscripciones i where i.evento_id = '43000000-0000-4000-8000-000000000001' and i.estudiante_id = auth.uid()), 'confirmada', 'P02: Bruno conserva la confirmación al emitir QR');
select is((select e.estado from public.eventos e where e.id = '43000000-0000-4000-8000-000000000001'), 'publicado', 'P03: el QR se solicita en un evento publicado');
insert into codigos (caso, codigo) values
    ('bruno_principal', public.mi_credencial('43000000-0000-4000-8000-000000000001')->>'codigo');
select pg_temp.claims('{"sub":"d3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
insert into codigos (caso, codigo) values
    ('diego_cierre', public.mi_credencial('43000000-0000-4000-8000-000000000003')->>'codigo');
select pg_temp.claims('{"sub":"e3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
insert into codigos (caso, codigo) values
    ('elena_cierre', public.mi_credencial('43000000-0000-4000-8000-000000000003')->>'codigo');

reset role;
insert into private.credenciales_asistencia (token, inscripcion_id, emitida_en)
select 'f3000000-0000-4000-8000-000000000001', id, pg_temp.hora('16:59:59')
from test_inscripciones where caso = 'carla_principal';
set local role authenticated;
select pg_temp.claims('{"sub":"b3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.retirar_inscripcion('43000000-0000-4000-8000-000000000004', '53000000-0000-4000-8000-000000000011')->>'estado', 'retirada', 'P23: liberar el cupo emite una oferta en vez de confirmar a Carla');
reset role;
select is((select estado from public.inscripciones where id = (select id from test_inscripciones where caso='carla_oferta')), 'oferta', 'P23: Carla debe aceptar la oferta antes de recibir credencial');
insert into private.credenciales_asistencia (token, inscripcion_id, emitida_en)
select 'f3000000-0000-4000-8000-000000000002', id, pg_temp.hora('16:59:59')
from test_inscripciones where caso = 'carla_oferta';

-- Solo el organizador habilitado y titular puede consultar o registrar.
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000002","role":"authenticated"}'::jsonb);
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: otro organizador no ve la lista del titular');
select throws_ok($$select public.registrar_asistencia('43000000-0000-4000-8000-000000000001','manual',null,'00000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: otro organizador no registra asistencia');
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: la persona asistente no consulta la lista completa');
select throws_ok($$select public.registrar_asistencia('43000000-0000-4000-8000-000000000001','qr',(select codigo from codigos where caso='ana_principal'),null)$$, '42501', null, 'P15: la persona asistente no puede aut marcarse');
select throws_ok($$select * from private.credenciales_asistencia$$, '42501', null, 'P15: la tabla privada de códigos no está disponible por API');
select throws_ok($$select private.ahora()$$, '42501', null, 'P15: el reloj interno no se expone');
reset role;
update public.permisos set organizador = false where id = '03000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: el titular sin habilitación vigente no accede al control');
reset role;
update public.permisos set organizador = true where id = '03000000-0000-4000-8000-000000000001';

-- Una baja revoca el QR; reingresar confirma la plaza pero emite otro secreto.
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.retirar_inscripcion('43000000-0000-4000-8000-000000000002', '53000000-0000-4000-8000-000000000007')->>'estado', 'retirada', 'P23: retirarse invalida la confirmación de rotación');
reset role;
select ok((select revocada_en is not null from private.credenciales_asistencia where token = substring((select codigo from codigos where caso='ana_rotacion_vieja') from 6)::uuid), 'P23: la baja revoca en servidor la credencial anterior');
set local role authenticated;
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is(public.inscribirme('43000000-0000-4000-8000-000000000002', false, '53000000-0000-4000-8000-000000000008')->>'estado', 'confirmada', 'P23: Ana puede confirmar de nuevo antes del cierre');
insert into codigos (caso, codigo) values
    ('ana_rotacion_nueva', public.mi_credencial('43000000-0000-4000-8000-000000000002')->>'codigo');
select isnt((select codigo from codigos where caso='ana_rotacion_nueva'), (select codigo from codigos where caso='ana_rotacion_vieja'), 'P23: una nueva confirmación no reutiliza un QR revocado');

-- La ventana se abre exactamente treinta minutos antes y no permite marcar antes.
reset role;
update reloj set instante = pg_temp.hora('17:29:59');
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P21: la lista aún no abre un segundo antes');
with respuesta as (
    select public.registrar_asistencia(
        '43000000-0000-4000-8000-000000000001', 'qr',
        (select codigo from codigos where caso='ana_principal'), null
    ) as r
)
select ok(r->>'resultado' = 'control_cerrado' and r->'nombre' = 'null'::jsonb and r->'inscripcion_id' = 'null'::jsonb, 'P21: el QR válido no registra ni revela el nombre antes de abrir') from respuesta;
reset role;
select is((select count(*) from public.asistencias), 0::bigint, 'P21: intentar antes de la ventana no escribe marcas');
set local role authenticated;

reset role;
update reloj set instante = pg_temp.hora('17:30');
set local role authenticated;
select ok((public.lista_asistencia('43000000-0000-4000-8000-000000000001')->>'ahora')::timestamptz = pg_temp.hora('17:30'), 'P21: el control abre en inicio menos treinta minutos');
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
with revocada as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000002', 'qr',
        (select codigo from codigos where caso='ana_rotacion_vieja'), null) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb,
          'P23: un QR revocado durante la ventana no registra ni revela la inscripción') from revocada;
with pagina as (select public.lista_asistencia('43000000-0000-4000-8000-000000000001', '', 1, 0) as r)
select ok(jsonb_array_length(r->'filas') = 1 and r->>'mas' = 'true', 'P15: paginación devuelve una fila y señala que hay más') from pagina;
with pagina as (select public.lista_asistencia('43000000-0000-4000-8000-000000000001', '', 1, 1) as r)
select ok(jsonb_array_length(r->'filas') = 1 and r->>'mas' = 'false', 'P15: la página final no anuncia filas adicionales') from pagina;
with busqueda as (select public.lista_asistencia('43000000-0000-4000-8000-000000000001', '  aNA  ', 50, 0) as r)
select ok(jsonb_array_length(r->'filas') = 1 and r#>>'{filas,0,nombre}' = 'Ana Contreras', 'P15: búsqueda nominal se recorta y no distingue mayúsculas') from busqueda;
with busqueda as (select public.lista_asistencia('43000000-0000-4000-8000-000000000001', 'Carla', 50, 0) as r)
select is(jsonb_array_length(r->'filas'), 0, 'P15: la lista excluye a quien permanece en espera') from busqueda;
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001', repeat('x',81))$$, '22023', null, 'P15: se rechaza una búsqueda de más de 80 caracteres');
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001', '', 101, 0)$$, '22023', null, 'P15: el límite de página no supera 100');
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001', '', 50, -1)$$, '22023', null, 'P15: el desplazamiento no admite valores negativos');

-- Códigos inventados, de otro evento, revocados o asociados a espera no revelan identidades.
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr', 'AGU1:00000000-0000-4000-8000-000000000001', null) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb and r->'inscripcion_id' = 'null'::jsonb, 'P23: un código fabricado falla sin revelar nombres') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr', (select codigo from codigos where caso='ana_rotacion_nueva'), null) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb, 'P23: un QR de otro evento no revela a su titular') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr', 'AGU1:f3000000-0000-4000-8000-000000000001', null) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb, 'P23: una referencia vinculada a espera no acredita asistencia') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000004', 'qr', 'AGU1:f3000000-0000-4000-8000-000000000002', null) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb, 'P23: una credencial de oferta no aceptada no acredita asistencia') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'manual', null, (select id from test_inscripciones where caso='carla_principal')) as r
)
select ok(r->>'resultado' = 'inscripcion_invalida' and r->'nombre' = 'null'::jsonb, 'P03: una inscripción en espera es inválida manualmente y sin datos personales') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'manual', null, (select id from test_inscripciones where caso='ana_rotacion')) as r
)
select ok(r->>'resultado' = 'inscripcion_invalida' and r->'nombre' = 'null'::jsonb, 'P03: una inscripción de otro evento no se marca ni identifica') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'manual', 'AGU1:00000000-0000-4000-8000-000000000001', (select id from test_inscripciones where caso='ana_principal')) as r
)
select ok(r->>'resultado' = 'inscripcion_invalida' and r->'nombre' = 'null'::jsonb, 'P03: el método manual no acepta simultáneamente un QR') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr', (select codigo from codigos where caso='ana_principal'), (select id from test_inscripciones where caso='ana_principal')) as r
)
select ok(r->>'resultado' = 'codigo_invalido' and r->'nombre' = 'null'::jsonb, 'P03: el método QR no acepta un identificador de inscripción') from invalida;

-- Primera marca y reintentos QR/manual: se conserva siempre la marca original.
with respuesta as (
    select public.registrar_asistencia(
        '43000000-0000-4000-8000-000000000001', 'qr',
        (select codigo from codigos where caso='ana_principal'), null
    ) as r
)
select ok(r->>'resultado' = 'registrada' and r->>'nombre' = 'Ana Contreras'
          and r->>'metodo' = 'qr' and (r->>'registrada_en')::timestamptz = pg_temp.hora('17:30')
          and (r->>'inscripcion_id')::uuid = (select id from test_inscripciones where caso='ana_principal'),
          'P22: el primer escaneo de Ana registra hora del servidor y método QR') from respuesta;
reset role;
update public.perfiles set nombre = 'Ana Actualizada' where id = 'a3000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'manual', null,
        (select id from test_inscripciones where caso='ana_principal')) as r
)
select ok(r->>'resultado' = 'ya_registrada' and r->>'nombre' = 'Ana Contreras' and r->>'metodo' = 'qr'
          and (r->>'registrada_en')::timestamptz = pg_temp.hora('17:30'),
          'P22: el reintento manual conserva el nombre, la marca QR y la hora originales') from respuesta;
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'manual', null,
        (select id from test_inscripciones where caso='bruno_principal')) as r
)
select ok(r->>'resultado' = 'registrada' and r->>'metodo' = 'manual' and r->>'nombre' = 'Bruno Silva', 'P22: la lista manual marca a Bruno una sola vez') from respuesta;
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr',
        (select codigo from codigos where caso='bruno_principal'), null) as r
)
select ok(r->>'resultado' = 'ya_registrada' and r->>'metodo' = 'manual'
          and (r->>'registrada_en')::timestamptz = pg_temp.hora('17:30'),
          'P22: el reintento QR conserva la marca manual y su hora') from respuesta;
select is(jsonb_array_length(public.lista_asistencia('43000000-0000-4000-8000-000000000001')->'filas'), 2, 'P22: los reintentos QR/manual conservan una fila por inscripción');
with lista as (
    select public.lista_asistencia('43000000-0000-4000-8000-000000000001', 'Contreras', 50, 0) as r
)
select ok(jsonb_array_length(r->'filas') = 1 and r#>>'{filas,0,nombre}' = 'Ana Contreras',
          'P22: la lista conserva y encuentra el nombre registrado aunque cambie el perfil') from lista;

-- RLS permite leer solo la marca de la propia inscripción; ningún cliente escribe.
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is((select count(*) from public.asistencias), 1::bigint, 'P15: Ana solo lee su asistencia');
select ok(public.mi_credencial('43000000-0000-4000-8000-000000000001') @> '{"codigo":null,"resultado":"ya_registrada"}', 'P22: la persona asistente ya no recibe un QR nuevo');
select is_empty($$select * from public.asistencias where inscripcion_id = (select id from test_inscripciones where caso='bruno_principal')$$, 'P15: Ana no lee la marca de Bruno');
select throws_ok($$insert into public.asistencias (inscripcion_id, marcada_por, nombre, registrada_en, metodo) values ((select id from test_inscripciones where caso='ana_principal'), auth.uid(), 'Ana Actualizada', pg_temp.hora('17:30'), 'manual')$$, '42501', null, 'P15: el cliente no inserta asistencias');
select throws_ok($$update public.asistencias set metodo = 'qr' where inscripcion_id = (select id from test_inscripciones where caso='ana_principal')$$, '42501', null, 'P15: el cliente no altera la marca original');
select throws_ok($$delete from public.asistencias where inscripcion_id = (select id from test_inscripciones where caso='ana_principal')$$, '42501', null, 'P15: el cliente no borra el historial');

select pg_temp.claims('{"sub":"b3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is((select count(*) from public.asistencias), 1::bigint, 'P15: Bruno solo lee su propia asistencia');
select pg_temp.claims('{"sub":"c3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is((select count(*) from public.asistencias), 0::bigint, 'P15: una persona en espera no ve marcas de asistentes');
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is((select count(*) from public.asistencias), 0::bigint, 'P15: el titular usa la RPC de lista, no lectura directa de todas las marcas');

-- La anulación conserva la asistencia pero invalida también un QR que ya se usó.
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000002', 'qr',
        (select codigo from codigos where caso='ana_rotacion_nueva'), null) as r
)
select ok(r->>'resultado' = 'registrada' and r->>'metodo' = 'qr', 'P03: la nueva credencial funciona en su evento') from respuesta;
reset role;
update reloj set instante = pg_temp.hora('17:45');
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
update public.eventos set estado = 'cancelado', motivo_cancelacion = 'Cierre de sede'
where id = '43000000-0000-4000-8000-000000000002';
reset role;
select is((select count(*) from public.asistencias a join public.inscripciones i on i.id = a.inscripcion_id where i.evento_id = '43000000-0000-4000-8000-000000000002'), 1::bigint, 'P25: cancelar no elimina la asistencia ya registrada');
select ok((select i.estado = 'cancelada' from public.inscripciones i where i.id = (select id from test_inscripciones where caso='ana_rotacion')), 'P25: la cancelación deja la inscripción cerrada sin tocar la asistencia');
select ok((select c.revocada_en is not null from private.credenciales_asistencia c
           where c.token = substring((select codigo from codigos where caso='ana_rotacion_nueva') from 6)::uuid), 'P23/P25: cancelar revoca la credencial activa');
set local role authenticated;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000002', 'qr',
        (select codigo from codigos where caso='ana_rotacion_nueva'), null) as r
)
select ok(r->>'resultado' = 'control_cerrado' and r->'nombre' = 'null'::jsonb, 'P23/P25: el cierre cancela el control QR sin revelar nombres') from invalida;
with invalida as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000002', 'manual', null,
        (select id from test_inscripciones where caso='ana_rotacion')) as r
)
select ok(r->>'resultado' = 'control_cerrado' and r->'nombre' = 'null'::jsonb, 'P23/P25: el cierre impide la marca manual sin revelar nombres') from invalida;
select pg_temp.claims('{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select is((select count(*) from public.asistencias), 2::bigint, 'P15/P25: incluso tras cancelar, Ana solo lee sus dos marcas');

-- El segundo exacto anterior al fin aún admite marca; al llegar a fin no escribe otra.
reset role;
update reloj set instante = pg_temp.hora('19:29:59');
set local role authenticated;
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000003', 'manual', null,
        (select id from test_inscripciones where caso='diego_cierre')) as r
)
select ok(r->>'resultado' = 'registrada' and (r->>'registrada_en')::timestamptz = pg_temp.hora('19:29:59'), 'P21: se registra un segundo antes del fin') from respuesta;
reset role;
update reloj set instante = pg_temp.hora('19:30');
set local role authenticated;
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000003')$$, '42501', null, 'P21: la lista se cierra exactamente al fin');
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000003', 'manual', null,
        (select id from test_inscripciones where caso='elena_cierre')) as r
)
select ok(r->>'resultado' = 'control_cerrado' and r->'nombre' = 'null'::jsonb, 'P21: al fin exacto no se registra ni se revela a otra persona') from respuesta;
reset role;
select is((select count(*) from public.asistencias a join public.inscripciones i on i.id = a.inscripcion_id where i.evento_id = '43000000-0000-4000-8000-000000000003'), 1::bigint, 'P21: después del cierre no se agrega una segunda marca');
set local role authenticated;
select pg_temp.claims('{"sub":"e3000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
select throws_ok($$select public.mi_credencial('43000000-0000-4000-8000-000000000003')$$, '42501', null, 'P21: una vez finalizado no se recupera la credencial');
select pg_temp.claims('{"sub":"03000000-0000-4000-8000-000000000001","role":"authenticated"}'::jsonb);
with respuesta as (
    select public.registrar_asistencia('43000000-0000-4000-8000-000000000001', 'qr',
        (select codigo from codigos where caso='ana_principal'), null) as r
)
select ok(r->>'resultado' = 'control_cerrado' and r->'nombre' = 'null'::jsonb,
          'P21: al cerrar no se expone el nombre de una marca previa') from respuesta;

reset role;
select ok(not has_table_privilege('service_role', 'private.credenciales_asistencia', 'SELECT')
          and not has_table_privilege('service_role', 'public.asistencias', 'SELECT'),
          'P15: service_role no consulta directamente códigos ni asistencias');
select ok(not has_function_privilege('service_role', 'public.mi_credencial(uuid)', 'EXECUTE')
          and not has_function_privilege('service_role', 'public.lista_asistencia(uuid,text,integer,integer)', 'EXECUTE')
          and not has_function_privilege('service_role', 'public.registrar_asistencia(uuid,text,text,uuid)', 'EXECUTE'),
          'P15: service_role no ejecuta las RPC de asistencia');
select pg_temp.claims('{"role":"anon"}'::jsonb);
set local role anon;
select throws_ok($$select * from public.asistencias$$, '42501', null, 'P15: anon no lee asistencias');
select throws_ok($$select public.lista_asistencia('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: anon no ejecuta la lista');
select throws_ok($$select public.mi_credencial('43000000-0000-4000-8000-000000000001')$$, '42501', null, 'P15: anon no ejecuta credenciales');
select throws_ok($$select public.registrar_asistencia('43000000-0000-4000-8000-000000000001','qr','AGU1:00000000-0000-4000-8000-000000000001',null)$$, '42501', null, 'P15: anon no registra asistencia');

select * from finish();
rollback;
