begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
set local time zone 'America/Santiago';
select * from no_plan();

-- La revisión programada es global. No adelantar el reloj sobre una fila ajena.
do $$
begin
    if exists (select from public.inscripciones where estado in ('espera', 'oferta')) then
        raise exception 'Ejecutar las pruebas de reservas en una base aislada sin esperas ni ofertas previas.';
    end if;
end;
$$;

-- El día sigue siendo futuro para las validaciones de publicación de H01.
-- Solo el dueño de esta transacción mueve el reloj. El rollback restaura la función.
create function pg_temp.hora(time) returns timestamptz language sql stable as $$
    select (current_date + 2 + $1) at time zone 'America/Santiago';
$$;
create temp table reloj (instante timestamptz not null) on commit drop;
insert into reloj values (pg_temp.hora('14:00'));
create or replace function private.ahora() returns timestamptz
language sql volatile set search_path = '' as $$
    select instante from pg_temp.reloj;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
    ('02000000-0000-4000-8000-000000000000', 'titular.h02@example.test', '{"nombre":"Titular"}'),
    ('a2000000-0000-4000-8000-000000000000', 'ana.h02@example.test', '{"nombre":"Ana"}'),
    ('b2000000-0000-4000-8000-000000000000', 'bruno.h02@example.test', '{"nombre":"Bruno"}'),
    ('c2000000-0000-4000-8000-000000000000', 'carla.h02@example.test', '{"nombre":"Carla"}'),
    ('d2000000-0000-4000-8000-000000000000', 'diego.h02@example.test', '{"nombre":"Diego"}'),
    ('e2000000-0000-4000-8000-000000000000', 'elena.h02@example.test', '{"nombre":"Elena"}'),
    ('f2000000-0000-4000-8000-000000000000', 'felipe.h02@example.test', '{"nombre":"Felipe"}'),
    ('72000000-0000-4000-8000-000000000000', 'externa.h02@example.test', '{"nombre":"Externa"}');
update permisos set organizador = true where id in
    ('02000000-0000-4000-8000-000000000000', 'b2000000-0000-4000-8000-000000000000');

-- Cinco recorridos independientes parten del mismo taller con dos cupos.
create temp table talleres (
    caso text primary key, con_fila boolean, id uuid unique default gen_random_uuid(), retiro uuid default gen_random_uuid()
) on commit drop;
insert into talleres (caso, con_fila) values
    ('Antes', true), ('Vence', true), ('Cron', true), ('Reingreso', true), ('Cambios', true),
    ('Frontera', false), ('Borrador', false), ('Propio', false);
create function pg_temp.taller(text) returns uuid language sql stable as $$
    select id from pg_temp.talleres where caso = $1;
$$;
grant select on talleres to authenticated;
grant execute on function pg_temp.hora(time), pg_temp.taller(text) to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"02000000-0000-4000-8000-000000000000","role":"authenticated"}';
insert into eventos (id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo)
select id, caso, 'taller', 'Práctica de reservas', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Centro', 'B-204', 2
from talleres where caso <> 'Propio';
update eventos set estado = 'publicado' where organizador_id = auth.uid() and id <> pg_temp.taller('Borrador');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(sql, '42501', null, 'P15: sin sesión no se accede a ' || caso) from (values
    ($$select * from inscripciones$$, 'inscripciones'),
    ($$select cupos_libres(null::eventos)$$, 'cupos del catálogo'),
    ($$select disponibilidad_evento(gen_random_uuid())$$, 'disponibilidad'),
    ($$select inscribirme(gen_random_uuid(), true, gen_random_uuid())$$, 'reserva'),
    ($$select retirar_inscripcion(gen_random_uuid(), gen_random_uuid())$$, 'retiro'),
    ($$select responder_oferta(gen_random_uuid(), gen_random_uuid(), true, gen_random_uuid())$$, 'respuesta'),
    ($$select * from mi_agenda()$$, 'Mi agenda')
) as intentos(sql, caso);

set local role authenticated;
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$select inscribirme(pg_temp.taller('Antes'), false, gen_random_uuid())$$,
                 '42501', null, 'P15: una sesión sin perfil no inscribe');
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok(sql, '42501', null, 'P15: ' || caso) from (values
    ($$select disponibilidad_evento(pg_temp.taller('Borrador'))$$, 'no se consulta el borrador ajeno'),
    ($$select inscribirme(pg_temp.taller('Borrador'), true, gen_random_uuid())$$, 'no se reserva un borrador ajeno'),
    ($$select * from private.ofertas$$, 'las ofertas no son públicas'),
    ($$select * from private.avisos$$, 'la cola no es pública'),
    ($$select private.revisar_ofertas()$$, 'el cliente no ejecuta la revisión global'),
    ($$select private.ahora()$$, 'el reloj interno no es una RPC de cliente'),
    ($$insert into inscripciones (evento_id, estudiante_id, estado)
       values (pg_temp.taller('Antes'), 'b2000000-0000-4000-8000-000000000000', 'confirmada')$$, 'no se inscribe a otra persona')
) as intentos(sql, caso);
select ok(cupos_libres(jsonb_populate_record(null::eventos, jsonb_build_object(
              'id', pg_temp.taller('Borrador'), 'estado', 'publicado', 'aforo', 2,
              'organizador_id', '02000000-0000-4000-8000-000000000000'))) is null,
          'P15: una ficha inventada no revela el aforo de un borrador oculto');

select is(count(*) filter (where inscribirme(id, false, gen_random_uuid()) @> '{"estado":"confirmada","libres":1}'),
          5::bigint, 'P02: Ana ocupa un cupo en cada taller') from talleres where con_fila;
select is(inscribirme(pg_temp.taller('Antes'), true, gen_random_uuid()) ->> 'estado', 'confirmada',
          'P02: otra solicitud de Ana conserva la confirmación');
select ok((select cupos_libres(e) = 1 from eventos e where id = pg_temp.taller('Antes')),
          'P02: la solicitud repetida no ocupa el segundo cupo');

set local request.jwt.claims = '{"sub":"b2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(count(*) filter (where inscribirme(id, false, gen_random_uuid()) @> '{"estado":"confirmada","libres":0}'),
          5::bigint, 'P25: Bruno es organizador y ocupa el último cupo en eventos ajenos') from talleres where con_fila;
insert into eventos (id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo) values
    (pg_temp.taller('Propio'), 'Propio', 'taller', 'Prueba', pg_temp.hora('18:00'), pg_temp.hora('19:30'), 'Sur', 'A-101', 1);
update eventos set estado = 'publicado' where id = pg_temp.taller('Propio');
select is(inscribirme(pg_temp.taller('Propio'), true, gen_random_uuid()) ->> 'resultado', 'propio',
          'P25: el mismo organizador no ocupa un cupo propio ni entra a la fila');
select is_empty($$select id from inscripciones where evento_id = pg_temp.taller('Propio')$$, 'P25: sin alta propia');
set local request.jwt.claims = '{"sub":"02000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$update eventos set aforo = 1 where id = pg_temp.taller('Cambios')$$,
                 '23514', null, 'P25: no se reduce el aforo por debajo de las dos confirmaciones');

reset role;
update reloj set instante = pg_temp.hora('14:05');
set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(inscribirme(pg_temp.taller('Antes'), false, '32000000-0000-4000-8000-000000000001')
              @> '{"resultado":"sin_cupos","estado":"sin_inscripcion","libres":0}',
          'P19: agotado el último cupo se pide consentimiento');
select is_empty($$select * from mi_agenda()$$, 'P15/P19: sin consentimiento no hay fila ni agenda ajena');
select throws_ok($$select inscribirme(pg_temp.taller('Antes'), true, '32000000-0000-4000-8000-000000000001')$$,
                 '22023', null, 'P19: no se recicla la operación para cambiar el consentimiento');
select is(count(*) filter (where inscribirme(id, true, gen_random_uuid()) @> '{"estado":"espera","posicion":1}'),
          5::bigint, 'P19: Carla toma el primer turno') from talleres where con_fila;
select is(count(*), 5::bigint, 'P15: aun sin filtro solo se leen las cinco inscripciones propias') from inscripciones;
select is_empty($$select id from inscripciones where estudiante_id <> auth.uid()$$, 'P15: RLS oculta a Ana y Bruno');
select throws_ok(sql, '42501', null, 'P15: ' || caso) from (values
    ($$update inscripciones set estado = 'confirmada' where evento_id = pg_temp.taller('Antes')$$, 'no se fuerza la confirmación'),
    ($$update inscripciones set turno = 0 where evento_id = pg_temp.taller('Antes')$$, 'no se altera la prioridad'),
    ($$delete from inscripciones where evento_id = pg_temp.taller('Antes')$$, 'no se borra la historia')
) as intentos(sql, caso);
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(count(*) filter (where inscribirme(id, true, gen_random_uuid()) @> '{"estado":"espera","posicion":2}'),
          5::bigint, 'P19: Diego entra segundo aunque el reloj no cambió') from talleres where con_fila;
set local request.jwt.claims = '{"sub":"e2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(count(*) filter (where inscribirme(id, true, gen_random_uuid()) ->> 'posicion' = '3'),
          4::bigint, 'P19: Elena entra tercera') from talleres where con_fila and caso <> 'Antes';
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(inscribirme(pg_temp.taller('Cambios'), true, gen_random_uuid()) ->> 'posicion', '4', 'P25: Felipe queda cuarto');

reset role;
update reloj set instante = pg_temp.hora('16:10');
set local role authenticated;
set local request.jwt.claims = '{"sub":"b2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(count(*) filter (where retirar_inscripcion(id, retiro) @> '{"estado":"retirada","libres":0}'),
          5::bigint, 'P19: al retirarse Bruno el cupo queda reservado, no libre') from talleres where con_fila;
select is(retirar_inscripcion(id, retiro) ->> 'estado', 'retirada',
          'P19: repetir el retiro no libera otro cupo') from talleres where caso = 'Antes';

-- Conservar los identificadores originales para responder incluso cuando ya haya otra oferta.
reset role;
create temp table primeras on commit drop as
select t.caso, o.id, o.emitida_en, o.vence from talleres t join inscripciones i on i.evento_id = t.id
join private.ofertas o on o.inscripcion_id = i.id where i.estudiante_id = 'c2000000-0000-4000-8000-000000000000';
create function pg_temp.primera(text) returns uuid language sql stable as $$
    select id from pg_temp.primeras where caso = $1;
$$;
grant select on primeras to authenticated;
grant execute on function pg_temp.primera(text) to authenticated;
select is(count(*), 5::bigint, 'P20: las cinco ofertas se emiten a las 16:10 y duran una hora como máximo')
from primeras where emitida_en = pg_temp.hora('16:10') and vence = pg_temp.hora('17:10');
select is(count(*), 5::bigint, 'P24: cada primera oferta deja un aviso pendiente sin intentos')
from primeras p join private.avisos a on a.oferta_id = p.id where a.estado = 'pendiente' and a.intentos = 0;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(disponibilidad_evento(pg_temp.taller('Antes')) @> '{"estado":"espera","posicion":1,"oferta_id":null,"vence":null,"libres":0}',
          'P19: la oferta ajena no cuenta en la fila ni se revela al siguiente turno');
select is(responder_oferta(pg_temp.taller('Antes'), pg_temp.primera('Antes'), true, gen_random_uuid()) ->> 'resultado',
          'oferta_invalida', 'P19: conocer el identificador no permite aceptar por Carla');
select ok((select cupos_libres(e) = 0 from eventos e where id = pg_temp.taller('Antes')),
          'P19: el catálogo descuenta también la oferta de otra cuenta');
set local request.jwt.claims = '{"sub":"e2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(inscribirme(pg_temp.taller('Antes'), false, gen_random_uuid()) ->> 'resultado', 'sin_cupos',
          'P19: una tercera cuenta no se salta la fila');
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(inscribirme(pg_temp.taller('Antes'), false, '32000000-0000-4000-8000-000000000001')
              @> '{"resultado":"sin_cupos","estado":"oferta"}',
          'P19: el reintento devuelve el resultado original y el estado actual, sin confirmar');
select is((retirar_inscripcion(pg_temp.taller('Antes'), gen_random_uuid()) ->> 'oferta_id')::uuid, pg_temp.primera('Antes'),
          'P19: una oferta no se abandona con retiro, requiere una respuesta explícita');
select ok((select (fila #>> '{reserva,oferta_id}')::uuid = pg_temp.primera('Antes')
                  and (fila #>> '{reserva,vence}')::timestamptz = pg_temp.hora('17:10')
                  and (fila #>> '{reserva,cierre}')::timestamptz = pg_temp.hora('17:30')
                  and fila #>> '{reserva,estado}' = 'oferta' and fila #>> '{evento,titulo}' = 'Antes'
                  and not ((fila -> 'evento') ?| array['inscripciones','ofertas','avisos','email','estudiante_id'])
                  and (fila -> 'reserva') - array['evento_id','aforo','libres','estado','posicion','oferta_id','vence','ahora','cierre','resultado'] = '{}'::jsonb
           from mi_agenda() as agenda(fila) where (fila #>> '{evento,id}')::uuid = pg_temp.taller('Antes')),
          'P15/P24: Mi agenda muestra la oferta personal y su plazo sin datos de la fila ni de correo');

-- Una confirmación más una oferta protegen ambos cupos. La ampliación sirve dos turnos más.
reset role;
update reloj set instante = pg_temp.hora('16:15');
set local role authenticated;
set local request.jwt.claims = '{"sub":"02000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$select id from inscripciones where evento_id = pg_temp.taller('Cambios')$$,
                'P15: ser titular no revela las inscripciones de otras personas');
select throws_ok($$update eventos set aforo = 1 where id = pg_temp.taller('Cambios')$$,
                 '23514', null, 'P25: no se recorta un cupo reservado por una oferta vigente');
select ok((select aforo = 2 and cupos_libres(e) = 0 from eventos e where id = pg_temp.taller('Cambios')),
          'P25: el rechazo mantiene aforo y ocupación');
update eventos set aforo = 4 where id = pg_temp.taller('Cambios');
reset role;
select is(array_agg(estado order by estudiante_id), array['confirmada','retirada','oferta','oferta','oferta','espera'],
          'P25: los dos nuevos cupos son de Diego y Elena; Felipe sigue esperando')
from inscripciones where evento_id = pg_temp.taller('Cambios');
create temp table ampliacion on commit drop as
select o.id from private.ofertas o join inscripciones i on i.id = o.inscripcion_id
where i.evento_id = pg_temp.taller('Cambios') and o.estado = 'pendiente';
set local role authenticated;
update eventos set inicio = pg_temp.hora('17:25') where id = pg_temp.taller('Cambios');
reset role;
select is(count(*), 3::bigint, 'P25: adelantar el taller acorta las mismas tres ofertas al nuevo cierre')
from private.ofertas join ampliacion using (id) where estado = 'pendiente' and vence = pg_temp.hora('16:55');
set local role authenticated;
update eventos set inicio = pg_temp.hora('18:20') where id = pg_temp.taller('Cambios');
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
with consulta as (select disponibilidad_evento(pg_temp.taller('Cambios')) as r)
select ok((r ->> 'cierre')::timestamptz = pg_temp.hora('17:50') and (r ->> 'vence')::timestamptz = pg_temp.hora('16:55')
          and (r ->> 'oferta_id')::uuid = pg_temp.primera('Cambios'),
          'P25: retrasar la hora mueve el cierre pero no prolonga ni sustituye la oferta') from consulta;
set local request.jwt.claims = '{"sub":"02000000-0000-4000-8000-000000000000","role":"authenticated"}';
update eventos set estado = 'cancelado', motivo_cancelacion = 'Cierre de sede' where id = pg_temp.taller('Cambios');
reset role;
select is(count(*), 6::bigint, 'P25: la cancelación conserva las seis filas, incluida la retirada de Bruno')
from inscripciones where evento_id = pg_temp.taller('Cambios') and estado = 'cancelada';
select ok(count(*) = 3 and bool_and(o.estado = 'cancelada' and o.vence = pg_temp.hora('16:55')),
          'P25: cancelar invalida las tres ofertas, no alarga plazos ni promueve a Felipe')
from private.ofertas o join inscripciones i on i.id = o.inscripcion_id where i.evento_id = pg_temp.taller('Cambios');
set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(responder_oferta(pg_temp.taller('Cambios'), pg_temp.primera('Cambios'), true, gen_random_uuid()) ->> 'resultado',
          'cancelado', 'P25: una oferta guardada no permite aceptar tras cancelar');
select is(inscribirme(pg_temp.taller('Cambios'), true, gen_random_uuid()) ->> 'resultado', 'cancelado',
          'P02: no se reabre la reserva cancelada');
select ok((select motivo_cancelacion = 'Cierre de sede' and nombre_organizador(e) = 'Titular'
           from eventos e where id = pg_temp.taller('Cambios')), 'P25: la inscrita conserva el motivo y el nombre del titular');
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok((select fila #>> '{reserva,estado}' = 'cancelada' and fila #>> '{evento,motivo_cancelacion}' = 'Cierre de sede'
           from mi_agenda() as agenda(fila) where (fila #>> '{evento,id}')::uuid = pg_temp.taller('Cambios')),
          'P25: la persona que esperaba también ve la cancelación en Mi agenda');
set local request.jwt.claims = '{"sub":"72000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$select id from eventos where id = pg_temp.taller('Cambios')$$, 'P15: el motivo no se expone a terceros');

-- Rechazar, salir y volver no permiten recuperar prioridad. Los reintentos conservan su identidad.
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(responder_oferta(pg_temp.taller('Reingreso'), pg_temp.primera('Reingreso'), false,
                           '32000000-0000-4000-8000-000000000002') ->> 'estado', 'rechazada', 'P20: Carla rechaza a tiempo');
select is(inscribirme(pg_temp.taller('Reingreso'), true, gen_random_uuid()) ->> 'posicion', '2',
          'P20: Carla vuelve detrás de Elena porque Diego ya tiene oferta');
set local request.jwt.claims = '{"sub":"e2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(retirar_inscripcion(pg_temp.taller('Reingreso'), '32000000-0000-4000-8000-000000000003') ->> 'estado',
          'retirada', 'P19: Elena abandona la espera');
select is(inscribirme(pg_temp.taller('Reingreso'), true, gen_random_uuid()) ->> 'posicion', '2',
          'P19: al reingresar Elena queda detrás de Carla');
select ok(retirar_inscripcion(pg_temp.taller('Reingreso'), '32000000-0000-4000-8000-000000000003')
              @> '{"estado":"espera","posicion":2}', 'P19: el retiro anterior no quita el turno nuevo');
set local request.jwt.claims = '{"sub":"b2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(inscribirme(pg_temp.taller('Reingreso'), true, gen_random_uuid()) ->> 'posicion', '3',
          'P19: tampoco recupera prioridad quien antes tuvo una confirmación');
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000000","role":"authenticated"}';
with consulta as (select disponibilidad_evento(pg_temp.taller('Reingreso')) as r)
select is(responder_oferta(pg_temp.taller('Reingreso'), (r ->> 'oferta_id')::uuid, false, gen_random_uuid()) ->> 'estado',
          'rechazada', 'P20: Diego recibió la oferta tras el rechazo y la declina') from consulta;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000000","role":"authenticated"}';
with respuesta as (select responder_oferta(pg_temp.taller('Reingreso'), pg_temp.primera('Reingreso'), true, gen_random_uuid()) as r)
select ok(r @> '{"resultado":"oferta_invalida","estado":"oferta"}' and (r ->> 'oferta_id')::uuid <> pg_temp.primera('Reingreso'),
          'P20: el enlace viejo no acepta la nueva oferta de la misma persona') from respuesta;
select is(responder_oferta(pg_temp.taller('Reingreso'), pg_temp.primera('Reingreso'), false,
                           '32000000-0000-4000-8000-000000000002') ->> 'estado', 'oferta',
          'P20: repetir el rechazo original no declina la segunda oferta');
select is(count(*), 1::bigint, 'P02: varios turnos y ofertas mantienen una sola inscripción personal')
from inscripciones where evento_id = pg_temp.taller('Reingreso');

-- Instantes independientes a ambos lados del vencimiento. Ningún cron se adelantó a la respuesta.
reset role;
update reloj set instante = pg_temp.hora('17:09:59');
set local role authenticated;
select ok(responder_oferta(pg_temp.taller('Antes'), pg_temp.primera('Antes'), true, '32000000-0000-4000-8000-000000000004')
              @> '{"estado":"confirmada","libres":0,"oferta_id":null}', 'P20: a las 17:09:59 la aceptación aún es válida');
select is(responder_oferta(pg_temp.taller('Antes'), pg_temp.primera('Antes'), true,
                           '32000000-0000-4000-8000-000000000004') ->> 'estado', 'confirmada', 'P19: reintento de la aceptación');
select is(responder_oferta(pg_temp.taller('Antes'), pg_temp.primera('Antes'), true, gen_random_uuid()) ->> 'estado',
          'confirmada', 'P19: pulsar otra vez tampoco duplica el cupo');
reset role;
select is(array_agg(estado order by estudiante_id), array['confirmada','retirada','confirmada','espera'],
          'P19: solo Ana y Carla están confirmadas y Diego conserva el turno')
from inscripciones where evento_id = pg_temp.taller('Antes');
update reloj set instante = pg_temp.hora('17:10');
set local role authenticated;
select ok(responder_oferta(pg_temp.taller('Vence'), pg_temp.primera('Vence'), true, gen_random_uuid())
              @> '{"resultado":"oferta_invalida","estado":"vencida"}', 'P20: a las 17:10 exactas no acepta aunque el cron no pasó');
select is(inscribirme(pg_temp.taller('Vence'), true, gen_random_uuid()) ->> 'posicion', '2',
          'P20: vencida la oferta, Carla vuelve detrás de Elena');
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000000","role":"authenticated"}';
with consulta as (select disponibilidad_evento(pg_temp.taller('Vence')) as r)
select ok(r ->> 'estado' = 'oferta' and (r ->> 'vence')::timestamptz = pg_temp.hora('17:30'),
          'P20: la respuesta tardía mueve el cupo a Diego solo hasta el cierre') from consulta;

reset role;
set local request.jwt.claims = '{}';
select is((select estado from private.ofertas where id = pg_temp.primera('Cron')), 'pendiente',
          'P20: el otro taller aún no ha recibido consultas al vencer');
do $$ begin perform private.revisar_ofertas(); perform private.revisar_ofertas(); end $$;
select is((select estado from private.ofertas where id = pg_temp.primera('Cron')), 'vencida',
          'P20: la revisión sin cliente vence la oferta de Carla');
select ok((select o.estado = 'pendiente' and o.emitida_en = pg_temp.hora('17:10') and o.vence = pg_temp.hora('17:30')
           from private.ofertas o join inscripciones i on i.id = o.inscripcion_id
           where i.evento_id = pg_temp.taller('Cron') and i.estudiante_id = 'd2000000-0000-4000-8000-000000000000'),
          'P20: dos revisiones sin sesión producen una oferta para Diego, limitada a veinte minutos');
create temp table limite on commit drop as
select o.id from private.ofertas o join inscripciones i on i.id = o.inscripcion_id
where i.evento_id = pg_temp.taller('Vence') and o.estado = 'pendiente';
grant select on limite to authenticated;

update reloj set instante = pg_temp.hora('17:15');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2000000-0000-4000-8000-000000000000","role":"authenticated"}';
with consulta as (select disponibilidad_evento(pg_temp.taller('Reingreso')) as r)
select ok(r ->> 'estado' = 'oferta' and (r ->> 'vence')::timestamptz = pg_temp.hora('17:30'),
          'P20: consultar disponibilidad también vence la segunda oferta de Carla y atiende a Elena') from consulta;
reset role;
update reloj set instante = pg_temp.hora('17:29:59');
set local role authenticated;
with consulta as (select disponibilidad_evento(pg_temp.taller('Reingreso')) as r)
select is(responder_oferta(pg_temp.taller('Reingreso'), (r ->> 'oferta_id')::uuid, true, gen_random_uuid()) ->> 'estado',
          'confirmada', 'P21: todavía se acepta un segundo antes del cierre') from consulta;
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(inscribirme(pg_temp.taller('Frontera'), false, gen_random_uuid()) ->> 'estado', 'confirmada',
          'P21: a las 17:29:59 aún se admite el alta');
set local request.jwt.claims = '{"sub":"b2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is(inscribirme(pg_temp.taller('Frontera'), false, gen_random_uuid()) ->> 'estado', 'confirmada',
          'P21: Bruno ocupa el segundo cupo antes del cierre');
select ok(retirar_inscripcion(pg_temp.taller('Frontera'), gen_random_uuid()) @> '{"estado":"retirada","libres":1}',
          'P21: a las 17:29:59 se admite el retiro');

reset role;
update reloj set instante = pg_temp.hora('17:30');
set local role authenticated;
set local request.jwt.claims = '{"sub":"b2000000-0000-4000-8000-000000000000","role":"authenticated","ahora":"2000-01-01T00:00:00Z"}';
select is(inscribirme(pg_temp.taller('Frontera'), true, gen_random_uuid()) ->> 'resultado', 'cerrado',
          'P21: a las 17:30 ni un cupo libre ni la hora del cliente permiten inscribirse');
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(retirar_inscripcion(pg_temp.taller('Frontera'), gen_random_uuid()) @> '{"resultado":"cerrado","estado":"confirmada"}',
          'P21: a las 17:30 no se puede retirar la confirmación');
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(responder_oferta(pg_temp.taller('Vence'), (select id from limite), true, gen_random_uuid())
              @> '{"resultado":"cerrado","estado":"cerrada","oferta_id":null}',
          'P21: a las 17:30 la última oferta ya no se acepta');
reset role;
set local request.jwt.claims = '{}';
do $$ begin perform private.revisar_ofertas(); end $$;
select is(array_agg(estado order by estudiante_id), array['confirmada','retirada','vencida','cerrada','cerrada'],
          'P21: sin abrir la app, el cierre extingue la oferta y la espera, conservando la confirmación')
from inscripciones where evento_id = pg_temp.taller('Cron');
select ok(count(*) = 2 and bool_and(o.estado = 'vencida'),
          'P21: las dos ofertas vencieron y al cierre no se emite una tercera para Elena')
from private.ofertas o join inscripciones i on i.id = o.inscripcion_id where i.evento_id = pg_temp.taller('Cron');
select is_empty($$select o.id from private.ofertas o join inscripciones i on i.id = o.inscripcion_id
                  join talleres t on t.id = i.evento_id where o.estado = 'pendiente'$$,
                'P21: no sobrevive ninguna oferta pendiente de los talleres');
select is_empty($$select o.id from private.ofertas o join inscripciones i on i.id = o.inscripcion_id
                  join talleres t on t.id = i.evento_id left join private.avisos a on a.oferta_id = o.id
                  group by o.id having count(a.oferta_id) <> 1$$,
                'P24: cada oferta tiene un solo aviso, incluso tras reingresos, reintentos y revisiones');

select * from finish();
rollback;
