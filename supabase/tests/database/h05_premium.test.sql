begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

insert into auth.users (id, raw_user_meta_data) values
    ('00000000-0000-4000-8000-000000000001', '{"nombre":"Ana","premium":true,"organizador":true}'),
    ('00000000-0000-4000-8000-000000000002', '{"nombre":"Bruno"}'),
    ('00000000-0000-4000-8000-000000000003', '{"nombre":"Carla","premium":true,"organizador":true}'),
    ('00000000-0000-4000-8000-000000000004', '{"nombre":"Organización de prueba"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
select ok((select not premium and not organizador from public.permisos),
          'P11: el alta y sus metadatos no conceden privilegios');
update public.perfiles set preferencias = '{"categorias_interes":["taller"],"recordatorios_activos":true,"anticipacion_minutos":60,"premium":true}'
where id = auth.uid();
select ok((select preferencias ->> 'premium' = 'true' from public.perfiles),
          'P11: guardar una preferencia premium falsa no cambia permisos');
select throws_ok($$update public.permisos set premium = true where id = auth.uid()$$,
                 '42501', null, 'P11: REST no puede habilitar premium desde el cliente');
select throws_ok($$select * from public.resumen_premium(90)$$,
                 '42501', null, 'P11: sin permiso no se lee el resumen');
select throws_ok($$select * from public.resumen_premium(45)$$,
                 '42501', null, 'P11: no se expone el resumen con un período inválido sin permiso');

reset role;
update public.permisos set premium = true where id in (
    '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'
);
update public.permisos set organizador = true where id = '00000000-0000-4000-8000-000000000004';

insert into public.eventos (id, organizador_id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo, estado)
values
    ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'H05 taller actual 1', 'taller', 'Fixture', now() - interval '15 days', now() - interval '14 days', 'Campus', 'Sala de prueba', 10, 'publicado'),
    ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'H05 charla actual', 'charla', 'Fixture', now() - interval '15 days', now() - interval '14 days', 'Campus', 'Sala de prueba', 10, 'publicado'),
    ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', 'H05 taller actual 2', 'taller', 'Fixture', now() - interval '15 days', now() - interval '14 days', 'Campus', 'Sala de prueba', 10, 'publicado'),
    ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'H05 taller anterior', 'taller', 'Fixture', now() - interval '61 days', now() - interval '60 days', 'Campus', 'Sala de prueba', 10, 'publicado'),
    ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004', 'H05 otra cuenta', 'otra', 'Fixture', now() - interval '15 days', now() - interval '14 days', 'Campus', 'Sala de prueba', 10, 'publicado');

insert into public.inscripciones (id, evento_id, estudiante_id, estado, turno, inscrita_en, actualizada_en)
values
    ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'confirmada', 1, now() - interval '16 days', now() - interval '15 days'),
    ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'confirmada', 2, now() - interval '16 days', now() - interval '15 days'),
    ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'confirmada', 3, now() - interval '16 days', now() - interval '15 days'),
    ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'confirmada', 4, now() - interval '62 days', now() - interval '61 days'),
    ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000002', 'confirmada', 5, now() - interval '16 days', now() - interval '15 days');

insert into public.asistencias (inscripcion_id, marcada_por, nombre, registrada_en, metodo)
values
    ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'Ana', now() - interval '15 days', 'manual'),
    ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'Ana', now() - interval '15 days', 'qr'),
    ('20000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', 'Ana', now() - interval '15 days', 'manual'),
    ('20000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'Ana', now() - interval '61 days', 'manual'),
    ('20000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004', 'Bruno', now() - interval '15 days', 'manual');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select sum(participaciones) from public.resumen_premium(30)), 3::numeric,
          'P11: 30 días incluyen solo asistencias recientes');
select is((select count(*) from public.resumen_premium(30)), 2::bigint,
          'P11: el período agrupa por categoría');
select is((select count(distinct periodo) from public.resumen_premium(90)), 2::bigint,
          'P11: 90 días separan los meses de asistencia');
select results_eq(
    $$select periodo, categoria, participaciones from public.resumen_premium(90) order by periodo, categoria$$,
    $$select date_trunc('month', (now() - interval '61 days') at time zone 'America/Santiago')::date, 'taller'::text, 1::bigint
      union all
      select date_trunc('month', (now() - interval '15 days') at time zone 'America/Santiago')::date, 'charla'::text, 1::bigint
      union all
      select date_trunc('month', (now() - interval '15 days') at time zone 'America/Santiago')::date, 'taller'::text, 2::bigint
      order by 1, 2$$,
    'P11: resumen exacto agrupado por mes y categoría');
select is((select count(*) from public.asistencias), 4::bigint,
          'P11: RLS limita la lectura a las asistencias de la cuenta');
select throws_ok($$select * from public.resumen_premium(45)$$,
                 '22023', null, 'P11: el backend rechaza períodos no admitidos');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select sum(participaciones) from public.resumen_premium(90)), 1::numeric,
          'P11: otra cuenta premium recibe solo su resumen');
select is((select count(distinct categoria) from public.resumen_premium(90)), 1::bigint,
          'P11: no se filtran categorías de otra cuenta');

reset role;
update public.permisos set premium = false where id = '00000000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$select * from public.resumen_premium(90)$$,
                 '42501', null, 'P11: revocar premium bloquea solicitudes con la misma sesión');

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select * from public.resumen_premium(90)$$,
                 '42501', null, 'P11: anon no puede ejecutar el resumen');
reset role;
select * from finish();
rollback;
