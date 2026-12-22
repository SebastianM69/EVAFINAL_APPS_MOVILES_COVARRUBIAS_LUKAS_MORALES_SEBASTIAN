begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

-- Los únicos cambios administrativos son el alta sintética, los permisos y
-- la preparación de horarios que ya no sería posible publicar hoy.
insert into auth.users (id, raw_user_meta_data) values
    ('00000000-0000-4000-8000-000000000001', '{"nombre":"Ana"}'),
    ('00000000-0000-4000-8000-000000000002', '{"nombre":"Bruno"}'),
    ('00000000-0000-4000-8000-000000000003', '{"nombre":"  ","rol":"organizador","organizador":true,"premium":true}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select nombre from perfiles), 'Estudiante', 'P11: alta con nombre vacío y sin perfiles ajenos');
select ok((select id = auth.uid() and not organizador and not premium from permisos),
          'P11: los metadatos no habilitan privilegios; solo se leen los propios');
update perfiles set nombre = 'Carla', preferencias = '{"organizador":true,"premium":true}' where id = auth.uid();
select ok((select nombre = 'Carla' and preferencias ->> 'premium' = 'true' from perfiles),
          'P11: se pueden guardar nombre y preferencias');
with cambios as (update perfiles set nombre = 'Suplantación' where id <> auth.uid() returning id)
select is(count(*), 0::bigint, 'P15: no se edita otro perfil') from cambios;
select throws_ok(sql, '42501', null, 'P15: ' || caso) from (values
    ($$update perfiles set id = gen_random_uuid()$$, 'no se cambia la identidad'),
    ($$insert into perfiles (id, nombre) values (gen_random_uuid(), 'Otro')$$, 'no se crea un perfil ajeno'),
    ($$delete from perfiles$$, 'no se eliminan perfiles'),
    ($$insert into permisos (id, organizador) values (auth.uid(), true)$$, 'no se crean permisos'),
    ($$update permisos set organizador = true, premium = true$$, 'no se alteran privilegios'),
    ($$delete from permisos$$, 'no se eliminan permisos'),
    ($$insert into eventos (titulo) values ('Intento')$$, 'las preferencias no permiten crear eventos')
) as intentos(sql, caso);
select ok((select not organizador and not premium from permisos), 'P15: privilegios iniciales intactos');

reset role;
update permisos set organizador = true where id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
select ok((select organizador and not premium from permisos), 'P11: habilitación administrativa independiente de premium');
select is((select nombre from perfiles), 'Ana', 'P11: nombre del alta intacto tras la edición ajena');

-- Borrador incompleto y protección de los campos de sistema.
insert into eventos (id, titulo) values ('10000000-0000-4000-8000-000000000001', 'Introducción a Git');
select ok((select organizador_id = auth.uid() and estado = 'borrador' and version = 1
                  and zona = 'America/Santiago' and actualizado_en = now() and aforo is null
           from eventos where id = '10000000-0000-4000-8000-000000000001'),
          'P03: borrador mínimo propio con identificador estable');
select throws_ok($$insert into eventos (id, titulo) values ('10000000-0000-4000-8000-000000000001', 'Duplicado')$$,
                 '23505', null, 'P03: reenviar el mismo identificador no duplica el evento');
select throws_ok(sql, '42501', null, 'P15: ' || caso) from (values
    ($$insert into eventos (titulo, organizador_id) values ('Otro', '00000000-0000-4000-8000-000000000002')$$, 'no se suplanta al titular en el alta'),
    ($$insert into eventos (titulo, version) values ('Otro', 100)$$, 'no se asigna versión inicial'),
    ($$insert into eventos (titulo, actualizado_en) values ('Otro', now())$$, 'no se impone reloj en el alta'),
    ($$insert into eventos (titulo, estado) values ('Otro', 'publicado')$$, 'no se publica directamente al crear'),
    ($$insert into eventos (titulo, estado) values ('Otro', 'cancelado')$$, 'no se crea cancelado'),
    ($$update eventos set id = gen_random_uuid()$$, 'no se cambia el identificador'),
    ($$update eventos set organizador_id = '00000000-0000-4000-8000-000000000002'$$, 'no se transfiere la propiedad'),
    ($$update eventos set version = 100$$, 'no se asigna versión en edición'),
    ($$update eventos set actualizado_en = now()$$, 'no se impone reloj en edición')
) as intentos(sql, caso);

select throws_ok('update eventos set ' || cambio || ' where id = ''10000000-0000-4000-8000-000000000001''',
                 '23514', null, 'P01: borrador rechaza ' || caso) from (values
    ($$titulo = E' \t\n'$$, 'título en blanco'),
    ($$tipo = 'otro'$$, 'tipo fuera de catálogo'),
    ($$inicio = now(), fin = now()$$, 'duración cero'),
    ($$inicio = now(), fin = now() - interval '1 hour'$$, 'horario invertido'),
    ($$fin = 'infinity'$$, 'fecha infinita'),
    ($$zona = 'UTC'$$, 'zona ajena al campus'),
    ($$aforo = 0$$, 'aforo cero'),
    ($$aforo = -1$$, 'aforo negativo'),
    ($$motivo_cancelacion = 'Cambio'$$, 'motivo sin cancelación'),
    ($$estado = 'publicado'$$, 'publicación incompleta'),
    ($$estado = 'cancelado', motivo_cancelacion = 'Cambio'$$, 'cancelación sin publicar')
) as intentos(cambio, caso);

update eventos set lugar = 'B-204' where id = '10000000-0000-4000-8000-000000000001' and version = 1;
with cambios as (update eventos set lugar = 'C-102' where id = '10000000-0000-4000-8000-000000000001' and version = 1 returning id)
select is(count(*), 0::bigint, 'P10: edición obsoleta sin filas afectadas') from cambios;
with cambios as (delete from eventos where id = '10000000-0000-4000-8000-000000000001' and version = 1 returning id)
select is(count(*), 0::bigint, 'P10: eliminación obsoleta sin filas afectadas') from cambios;
select ok((select lugar = 'B-204' and version = 2 and actualizado_en > now() and organizador_id = auth.uid()
           from eventos where id = '10000000-0000-4000-8000-000000000001'),
          'P03/P10: solo se guardó la edición vigente con versión y reloj de servidor');
with cambios as (delete from eventos where id = '10000000-0000-4000-8000-000000000001' and version = 2 returning id)
select is(count(*), 1::bigint, 'P03: eliminación física de un borrador propio') from cambios;
select is_empty($$select id from eventos where id = '10000000-0000-4000-8000-000000000001'$$, 'P03: borrador ausente al recargar');

-- Un borrador completo permite probar cada requisito por separado.
insert into eventos (id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo) values
    ('10000000-0000-4000-8000-000000000002', 'Git', 'taller', 'Control de versiones', now() + interval '1 day', now() + interval '2 days', 'Centro', 'B-204', 15),
    ('10000000-0000-4000-8000-000000000003', 'Privado', 'charla', 'Prueba', now() + interval '1 day', now() + interval '2 days', 'Sur', 'C-101', 1);
select throws_ok('update eventos set estado = ''publicado'', ' || cambio || ' where id = ''10000000-0000-4000-8000-000000000002''',
                 '23514', null, 'P01: publicación rechaza ' || caso) from (values
    ($$titulo = ' Git '$$, 'espacios sobrantes'),
    ($$tipo = null$$, 'tipo ausente'),
    ($$descripcion = null$$, 'descripción ausente'),
    ($$descripcion = E'\n'$$, 'descripción vacía'),
    ($$inicio = null$$, 'inicio ausente'),
    ($$fin = null$$, 'fin ausente'),
    ($$inicio = now() + interval '30 minutes'$$, 'cierre ya alcanzado'),
    ($$sede = null$$, 'sede ausente'),
    ($$sede = ' '$$, 'sede vacía'),
    ($$lugar = null$$, 'lugar ausente'),
    ($$lugar = ' '$$, 'lugar vacío'),
    ($$aforo = null$$, 'aforo ausente'),
    ($$motivo_cancelacion = 'Cambio'$$, 'motivo de cancelación anticipado')
) as intentos(cambio, caso);
update eventos set estado = 'publicado' where id = '10000000-0000-4000-8000-000000000002' and version = 1;
update eventos set lugar = 'B-305', aforo = 10, inicio = now() + interval '3 hours'
where id = '10000000-0000-4000-8000-000000000002' and version = 2;
select ok((select estado = 'publicado' and version = 3 and lugar = 'B-305' and aforo = 10 and inicio = now() + interval '3 hours'
           from eventos where id = '10000000-0000-4000-8000-000000000002'), 'P01: publicación y edición mientras sigue abierto el plazo');

reset role;
create temp table originales on commit drop as
select * from eventos where organizador_id = '00000000-0000-4000-8000-000000000001';
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(sql, '42501', null, 'P15: anónimo sin acceso a ' || caso) from (values
    ($$select * from perfiles$$, 'perfiles'),
    ($$select * from permisos$$, 'permisos'),
    ($$select * from eventos$$, 'eventos'),
    ($$select nombre_organizador(null::eventos)$$, 'nombres de organizadores'),
    ($$insert into eventos (titulo) values ('Intruso')$$, 'creación'),
    ($$update eventos set titulo = 'Intruso'$$, 'edición'),
    ($$delete from eventos$$, 'eliminación')
) as intentos(sql, caso);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select nombre_organizador(e) from eventos e where id = '10000000-0000-4000-8000-000000000002'),
          'Ana', 'P11: detalle publicado con nombre del titular');
select is_empty($$select id from perfiles where id <> auth.uid()$$, 'P15: el detalle no abre acceso a perfiles ajenos');
select is_empty($$select id from eventos where id = '10000000-0000-4000-8000-000000000003'$$, 'P15: borrador invisible');
select is(nombre_organizador(jsonb_populate_record(null::eventos,
          '{"id":"10000000-0000-4000-8000-000000000002","organizador_id":"00000000-0000-4000-8000-000000000002"}')),
          null::text, 'P15: un titular inventado no resuelve nombres de terceros');
select is(nombre_organizador(jsonb_populate_record(null::eventos,
          '{"id":"10000000-0000-4000-8000-000000000003","organizador_id":"00000000-0000-4000-8000-000000000001","estado":"publicado"}')),
          null::text, 'P15: simular una publicación no revela el nombre de un evento oculto');
with cambios as (update eventos set lugar = 'Intruso' returning id)
select is(count(*), 0::bigint, 'P15: estudiante no edita ni omitiendo filtros') from cambios;
with cambios as (update eventos set estado = 'publicado' where id = '10000000-0000-4000-8000-000000000003' returning id)
select is(count(*), 0::bigint, 'P15: estudiante no publica el borrador ajeno') from cambios;
with cambios as (delete from eventos returning id)
select is(count(*), 0::bigint, 'P15: estudiante no elimina eventos') from cambios;
reset role;
update permisos set premium = true where id = '00000000-0000-4000-8000-000000000003';
set local role authenticated;
select ok((select premium and not organizador from permisos), 'P11: premium no implica ser organizador');
select throws_ok($$insert into eventos (titulo) values ('Intento premium')$$, '42501', null, 'P15: premium no habilita la creación');
with cambios as (update eventos set estado = 'publicado' returning id)
select is(count(*), 0::bigint, 'P15: premium no habilita la publicación') from cambios;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
select ok((select organizador from permisos), 'P15: segundo organizador habilitado');
with cambios as (update eventos set lugar = 'Intruso' returning id)
select is(count(*), 0::bigint, 'P15: organizador ajeno no edita') from cambios;
with cambios as (update eventos set estado = 'cancelado', motivo_cancelacion = 'Intruso' returning id)
select is(count(*), 0::bigint, 'P15: organizador ajeno no cancela') from cambios;
with cambios as (delete from eventos returning id)
select is(count(*), 0::bigint, 'P15: organizador ajeno no borra') from cambios;

-- Revocar sin renovar la sesión: mismas credenciales, permiso efectivo distinto.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
reset role;
update permisos set organizador = false where id = '00000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$insert into eventos (titulo) values ('Revocado')$$, '42501', null, 'P11: revocado no crea');
with cambios as (update eventos set estado = 'publicado' where id = '10000000-0000-4000-8000-000000000003' returning id)
select is(count(*), 0::bigint, 'P11: revocado no publica su propio borrador') from cambios;
with cambios as (update eventos set titulo = 'Otro' returning id)
select is(count(*), 0::bigint, 'P11: revocado no edita') from cambios;
with cambios as (delete from eventos returning id)
select is(count(*), 0::bigint, 'P11: revocado no elimina su borrador') from cambios;
reset role;
select results_eq($$select * from eventos where organizador_id = '00000000-0000-4000-8000-000000000001' order by id$$,
                  $$select * from originales order by id$$, 'P15: publicación y borrador íntegros tras todas las denegaciones');
update permisos set organizador = true where id = '00000000-0000-4000-8000-000000000001';
set local role authenticated;

-- Las transiciones del titular tampoco se delegan a la interfaz.
select throws_ok('update eventos set ' || cambio || ' where id = ''10000000-0000-4000-8000-000000000002''',
                 '23514', null, 'P01: publicación rechaza ' || caso) from (values
    ($$estado = 'borrador'$$, 'regreso a borrador'),
    ($$inicio = now() + interval '20 minutes'$$, 'nuevo cierre fuera de plazo'),
    ($$estado = 'cancelado'$$, 'cancelación sin motivo'),
    ($$estado = 'cancelado', motivo_cancelacion = '  '$$, 'motivo vacío'),
    ($$estado = 'cancelado', motivo_cancelacion = 'Cambio', lugar = 'Otra sala'$$, 'cancelación con edición simultánea')
) as intentos(cambio, caso);
with cambios as (delete from eventos where id = '10000000-0000-4000-8000-000000000002' returning id)
select is(count(*), 0::bigint, 'P03: no se elimina una publicación') from cambios;
update eventos set estado = 'cancelado', motivo_cancelacion = 'Cierre de sede'
where id = '10000000-0000-4000-8000-000000000002' and version = 3;
select ok((select estado = 'cancelado' and motivo_cancelacion = 'Cierre de sede' and version = 4
           from eventos where id = '10000000-0000-4000-8000-000000000002'), 'P01: cancelación visible al titular');
select throws_ok($$update eventos set estado = 'publicado', motivo_cancelacion = null where id = '10000000-0000-4000-8000-000000000002'$$,
                 '23514', null, 'P01: no se reactiva el evento cancelado');
select throws_ok($$update eventos set motivo_cancelacion = 'Otro' where id = '10000000-0000-4000-8000-000000000002'$$,
                 '23514', null, 'P01: motivo definitivo');
with cambios as (delete from eventos returning id)
select is(array_agg(id), array['10000000-0000-4000-8000-000000000003'::uuid],
          'P03: incluso sin filtro solo desaparece el borrador propio') from cambios;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is_empty($$select id from eventos where id = '10000000-0000-4000-8000-000000000002'$$, 'P01: cancelado fuera del catálogo');
reset role;
select ok((select (to_jsonb(e) - array['estado','motivo_cancelacion','version','actualizado_en']) =
                  (to_jsonb(o) - array['estado','motivo_cancelacion','version','actualizado_en'])
                  and e.actualizado_en > o.actualizado_en and e.motivo_cancelacion = 'Cierre de sede'
           from eventos e join originales o using (id) where e.id = '10000000-0000-4000-8000-000000000002'),
          'P01: la cancelación conserva la ficha original y su motivo');

-- Instantes relativos al inicio de esta transacción: no hay esperas ni reloj del cliente.
insert into eventos (id, organizador_id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo, estado)
select id, '00000000-0000-4000-8000-000000000001', 'Encuentro', 'otra', 'Bienvenida', inicio, fin, 'Centro', 'B-204', 20, 'publicado'
from (values
    ('10000000-0000-4000-8000-000000000004'::uuid, now() + interval '30 minutes', now() + interval '1 hour'),
    ('10000000-0000-4000-8000-000000000005'::uuid, now() - interval '10 minutes', now() + interval '1 hour'),
    ('10000000-0000-4000-8000-000000000006'::uuid, now() - interval '1 hour', now())
) as horarios(id, inicio, fin);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$update eventos set inicio = now() + interval '2 days', fin = now() + interval '3 days'
                   where id = '10000000-0000-4000-8000-000000000004'$$,
                 '23514', null, 'P01: no se reabre el plazo moviendo la fecha tras el cierre');
select throws_ok($$update eventos set lugar = 'Intruso' where id = '10000000-0000-4000-8000-000000000005'$$,
                 '23514', null, 'P01: no se edita durante el evento');
select throws_ok($$update eventos set estado = 'cancelado', motivo_cancelacion = 'Tarde'
                   where id = '10000000-0000-4000-8000-000000000006'$$,
                 '23514', null, 'P01: no se cancela desde el término');
select throws_ok($$update eventos set fin = now() + interval '1 hour' where id = '10000000-0000-4000-8000-000000000006'$$,
                 '23514', null, 'P01: no se extiende un evento terminado');
update eventos set estado = 'cancelado', motivo_cancelacion = 'Evacuación'
where id in ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005');
select is(count(*), 2::bigint, 'P01: antes del fin se admite cancelar sin editar antes y después del inicio')
from eventos where id in ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005')
    and estado = 'cancelado' and motivo_cancelacion = 'Evacuación' and version = 2 and lugar = 'B-204' and fin = now() + interval '1 hour';
select ok((select estado = 'publicado' and fin = now() and version = 1 and motivo_cancelacion is null
           from eventos where id = '10000000-0000-4000-8000-000000000006'), 'P01: evento finalizado intacto');

reset role;
select * from finish();
rollback;
