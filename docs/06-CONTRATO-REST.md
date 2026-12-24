# 06 · Contrato de la API REST

**Decisión confirmada** · El proyecto usará Supabase Auth, PostgreSQL y la API REST de Supabase. La interfaz móvil se desarrollará con React Native, Expo y TypeScript. El registro comienza como estudiante. La habilitación de organizadores se administra directamente en Supabase, sin panel administrativo en el cliente. Los nombres de tablas y las demás reglas detalladas se presentan como propuesta.

**Estado H03.** La [migración H01](../supabase/migrations/20261221000000_acceso_y_eventos.sql) y sus [pruebas REST](evidencias/h01/rest.txt) acreditan perfiles, permisos y CRUD. La [migración H02](../supabase/migrations/20261223000000_reservas.sql) incorpora inscripciones, fila y ofertas; véanse las [llamadas REST](evidencias/h02/rest.txt) y el [cliente móvil](../src/data/reservations.ts). H03 añade [credenciales y asistencia](../supabase/migrations/20261223120000_asistencia.sql) y el [cliente REST](../src/data/attendance.ts); está cerrado con límites en `main` (`879a42e`), revisión del equipo aprobada y aceptación funcional 100% comunicada por el usuario principal. El usuario confirma QR óptico y GPS en Android/iOS; el backend no atribuye la fila QR a plataforma. Resultados y límites: [pgTAP](evidencias/h03/pgtap.txt), [REST](evidencias/h03/rest.txt), regresión de [ubicación](../tests/campus-location.test.tsx) y [permiso de cámara](../tests/attendance-control.test.tsx), y [reporte H03](evidencias/h03/informe-revision-h03-20261224.md).

## Recorrido de una operación

1. La persona inicia sesión con Supabase Auth. La app obtiene una sesión y muestra las acciones disponibles para su perfil.
2. La app llama a la API de datos con la clave publicable del proyecto y el token de acceso de la sesión. La autorización efectiva depende de los permisos de PostgreSQL y de las políticas de seguridad por fila (RLS).
3. La base comprueba identidad, rol, propiedad, estado del evento y restricciones. El cliente verifica la respuesta y las filas afectadas antes de confirmar el cambio en la interfaz.
4. Si el dispositivo pierde la conexión, conserva el borrador como pendiente. Al reconectar, vuelve a validar la sesión y consulta el estado actual antes de reenviar.

La API se genera mediante PostgREST a partir del esquema expuesto. El entregable incluirá migraciones, permisos, políticas, datos de prueba, peticiones HTTP reproducibles, pruebas y resultados. No se necesita un segundo servidor para exponer estas operaciones básicas.

## Alta y habilitación aprobadas

El registro y la edición de perfil no conceden permisos de publicación. El acceso a la gestión de organizadores queda fuera de la aplicación móvil. Proponemos mantener la habilitación en una tabla protegida de Supabase que solo pueda cambiarse en un entorno administrativo autorizado. La ausencia de una habilitación activa equivale a una cuenta de estudiante.

La API deberá comprobar la autorización vigente al modificar un evento, incluso si una pantalla antigua sigue mostrando el botón de publicación. El nombre, las preferencias y otros [datos editables por el usuario](https://supabase.com/docs/guides/database/postgres/row-level-security) no serán fuente de privilegios. Verificar el alta, la habilitación y la revocación en P11 y P15.

## Modelo mínimo sugerido

| Recurso | Datos esenciales | Restricción a verificar |
|---|---|---|
| `perfiles` | Identificador de cuenta, nombre visible y preferencias | Cada usuario modifica solo sus campos permitidos. No se asigna rol ni premium editando su perfil. |
| `permisos` | Cuenta, habilitación de organizador y acceso premium independiente | Escritura únicamente desde un entorno de confianza. El cliente consulta solo sus permisos efectivos. |
| `eventos` | Id estable, organizador, título, descripción, tipo, inicio, fin, zona, lugar, aforo, estado y versión | Para publicar, aforo entero positivo, inicio a más de 30 minutos y fin posterior al inicio. Organizador inmutable. Edición propia con autorización activa. |
| `inscripciones` | Evento, cuenta participante, turno, estado y fecha de registro | Ambos identificadores son obligatorios. Unicidad por evento y estudiante mientras se conserve la fila. Inscripción personal en evento ajeno publicado y con plazo abierto. |
| Agenda privada local | Evento del dispositivo, calendario de origen e identificador vinculado | No convertir una importación personal en una actividad del campus. |

Se distinguen borrador, publicado y cancelado. Para demostrar la eliminación se borrará un borrador propio sin inscripciones. Una actividad publicada con participantes se cancela conservando el registro. Inscribirse acredita intención de asistir. El titular registra la presencia mediante el QR de la inscripción o la lista manual. El [flujo funcional](07-FLUJO-EVENTOS.md) fija los límites de tiempo y cupos.

## Operaciones REST

Rutas relativas a `/rest/v1`. Los identificadores entre llaves representan valores del caso de prueba. Supabase Auth gestiona registro, inicio, renovación y cierre de sesión. Usar sesiones de usuarios de prueba para verificar los permisos. Las operaciones administrativas quedan fuera de la app.

| Caso | Método y ruta | Respuesta que debe comprobarse |
|---|---|---|
| Crear | `POST /eventos` | Un borrador nuevo que pertenece al organizador autenticado. Rechazar intentos de suplantar al propietario. |
| Listar | `GET /eventos?select=*,cupos_libres&estado=eq.publicado&fin=gt.now&order=inicio.asc,id.asc&limit=20` | Actividades publicadas sin finalizar. Antes del cierre, el cálculo descuenta confirmadas, ofertas vigentes y turnos con derecho preferente. |
| Consultar | `GET /eventos?id=eq.{id}` | Cero o una fila visible según los permisos y la existencia del evento. |
| Publicar o editar | `PATCH /eventos?id=eq.{id}&version=eq.{version}` | Un cambio autorizado. La base incrementa la versión. Una edición antigua no sobrescribe la más reciente. |
| Cancelar | `PATCH /eventos?id=eq.{id}&version=eq.{version}` | Cambio de estado autorizado. El evento cancelado queda visible para las personas afectadas y no admite altas nuevas. |
| Eliminar | `DELETE /eventos?id=eq.{id}&estado=eq.borrador&version=eq.{version}` | Se elimina una sola fila propia. Repetir la consulta y acreditar que el borrador desapareció. |

El filtro de la petición es una ayuda para seleccionar filas. La base debe aplicar los permisos aunque se omita el filtro. Para cambios individuales, solicitar la representación de las filas afectadas y comprobar cantidad e identidad. Una respuesta HTTP satisfactoria con cero filas modificadas no permite anunciar que se guardó el cambio. Si no se identifica la causa, recargar el recurso con los permisos de la sesión antes de ofrecer el siguiente paso.

## Inscripciones y asistencia desde la API REST

El CRUD de `eventos` se mantiene mediante POST, GET, PATCH y DELETE. Las reservas utilizan [funciones transaccionales llamadas mediante PostgREST](https://docs.postgrest.org/en/stable/references/api/functions.html). La sesión identifica al actor. El cliente no elige quién obtiene el siguiente cupo, un turno, una hora de vencimiento ni un estado final.

| Operación | Ruta relativa a `/rest/v1` | Regla de aceptación |
|---|---|---|
| Consultar cupos | `POST /rpc/disponibilidad_evento` | Devuelve aforo, cupos libres y estado personal. El usuario ve su posición y su propia oferta, sin datos de otros inscritos |
| Solicitar un cupo | `POST /rpc/inscribirme` | Recibe evento, consentimiento para entrar en espera e identificador de operación. Confirma una reserva, asigna turno o informa que se requiere consentimiento |
| Consultar agenda | `POST /rpc/mi_agenda` | Cuerpo `{}`. Devuelve pares `evento` y `reserva` de la sesión, revisando los vencimientos. `GET /inscripciones` solo permite leer las filas propias y no adelanta la fila |
| Retirarse o salir de espera | `POST /rpc/retirar_inscripcion` | Solo titular, antes del cierre. Liberar el cupo si lo tenía, invalidar el QR y atender a la fila |
| Aceptar o rechazar | `POST /rpc/responder_oferta` | Cuenta destinataria, identificador de la oferta exacta, respuesta e identificador de operación. Rechazar una oferta antigua o fuera de plazo |
| Ver QR propio | `POST /rpc/mi_credencial` | Recibe `p_evento`. Solo una inscripción confirmada obtiene el código opaco; después de registrar asistencia devuelve el estado existente sin emitir otro código |
| Lista de control | `POST /rpc/lista_asistencia` | Recibe evento, búsqueda y página. Solo el organizador titular habilitado, durante la ventana de asistencia; devuelve inscripciones confirmadas |
| Registrar presencia | `POST /rpc/registrar_asistencia` | Recibe `p_evento`, `p_metodo` (`qr` o `manual`) y exactamente uno de `p_codigo` o `p_inscripcion`. El servidor valida titular, evento, inscripción confirmada y horario; reintentos conservan la primera marca |

**H03 · Cuerpos de asistencia.** `mi_credencial` recibe `p_evento`; `lista_asistencia` recibe `p_evento`, `p_busqueda`, `p_limite` y `p_offset`; `registrar_asistencia` recibe `p_evento`, `p_metodo`, `p_codigo` o `p_inscripcion`. En QR, `p_codigo` contiene la referencia opaca y `p_inscripcion` es nulo; en modo manual ocurre lo contrario. La respuesta distingue `registrada`, `ya_registrada`, `codigo_invalido`, `inscripcion_invalida` y `control_cerrado`. H03 no usa `p_operacion`: la clave única por inscripción y el bloqueo del evento conservan una sola marca y su método inicial.

### Datos y transacciones

En H02 la consulta de una ficha recibe `p_evento` (UUID). Toda acción añade `p_operacion` (UUID estable por intento lógico). `inscribirme` recibe además `p_espera` (booleano explícito). Para salir de una confirmación o espera, `retirar_inscripcion` solo necesita los dos UUID. `responder_oferta` requiere también `p_oferta` y `p_aceptar`. Cambiar la solicitud reutilizando su identificador produce `22023`.

La respuesta contiene `evento_id`, `aforo`, `libres`, `estado`, `posicion`, `oferta_id`, `vence`, `ahora`, `cierre` y `resultado`. Únicamente la persona en espera recibe posición; solo la destinataria ve el identificador de su oferta vigente y su plazo. Un reintento devuelve el resultado original y el **estado actual**. Por ejemplo, `sin_cupos` no inscribe en la fila. El consentimiento posterior corresponde a otra operación. Los rechazos de negocio pueden llegar con HTTP 200: comprobar el estado y el resultado, no solo el código HTTP.

- Añadir a `inscripciones` un estado, un turno estable para cada entrada en espera y la fecha del último cambio. Mantener una fila por combinación de evento y usuario. Una nueva solicitud posterior al retiro genera un turno nuevo y deja inválidas las referencias de la inscripción anterior.
- Mantener `ofertas` con identidad propia, inscripción, fecha de emisión, fecha límite y resultado. Una única oferta activa por inscripción. Reservar capacidad mientras esté vigente. Conservar el resultado de las ofertas antiguas para impedir que una acción atrasada acepte una oferta posterior.
- **H03.** `public.asistencias` tiene una marca por inscripción y conserva organizador, nombre al registrar, hora del servidor y método inicial. Las credenciales `AGU1` se guardan en `private.credenciales_asistencia`; la tabla no se expone por REST y los permisos revocan el código al retirar la inscripción o cancelar el evento.
- Serializar los cambios de una actividad con un [bloqueo de su fila](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS) o mecanismo transaccional equivalente. Una vez adquirido, obtener la hora actual, revisar autorización y estado, invalidar ofertas vencidas, comprobar la operación y atender los turnos. Antes de conceder un cupo nuevo, atender a las personas que ya esperaban.
- Conservar un identificador estable por acción y usuario. Un reintento de la misma petición no debe emitir otra oferta, liberar dos veces un cupo ni producir una segunda marca. El resultado se confirma al completar la transacción. Evitar llamadas de red dentro del bloqueo.
- Para emitir una oferta, tomar el menor turno elegible. Calcular `vence = min(emisión + 1 hora, inicio − 30 minutos)`. Emitir solo si queda tiempo positivo. La aceptación exige `ahora < vence`. El control exige `inicio − 30 minutos ≤ ahora < fin`. Calcular todos los instantes en el servidor. El cliente únicamente presenta el horario local.
- La edición del aforo y la cancelación deben aplicar las mismas garantías aunque el titular use el endpoint REST directo. Proteger las transiciones mediante validaciones y controles en la base. Impedir ediciones directas de inscripciones, ofertas o asistencias que omitan las operaciones autorizadas. No permitir que una cuenta se otorgue privilegios.

### Vencimientos y correo electrónico

**Acuerdo funcional.** La app muestra la oferta al consultar la agenda y el servidor envía un correo. El plazo empieza al crear la oferta, independientemente de cuándo se lea el mensaje. El correo informa y la app autenticada concede el cupo.

**H02 local.** [Supabase Cron](https://supabase.com/docs/guides/cron) ejecuta `private.revisar_ofertas()` cada minuto. La [promoción sin clientes](evidencias/h02/cron.txt) se probó con el programador activo. Las acciones y consultas de disponibilidad y agenda revisan los plazos aunque no haya pasado la tarea. La hora límite no se amplía.

Al emitir una oferta, la misma transacción crea un aviso privado único. El [proceso de correo local](../scripts/correo.mjs) reclama mensajes listos, comprueba que sigan vigentes y entrega a la [API de Mailpit](https://mailpit.axllent.org/docs/api-v1/) fuera de la transacción. Hay hasta tres intentos separados por 30 segundos. Si se pierde el acuse, [busca la etiqueta de la oferta](https://mailpit.axllent.org/docs/usage/search-filters/) antes de reenviar. El resultado vigente de la app prevalece sobre cualquier mensaje recibido. No se instaló una Edge Function ni se habilitó envío externo.

- Entorno local. Usar un adaptador que entregue el mensaje a un buzón de pruebas, por ejemplo [Mailpit del entorno local de Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started). Verificar destinatario sintético, fecha límite, contenido y ausencia de duplicados. Probar una falla del adaptador. No enviar a terceros para demostrar el flujo.
- Entorno real. Una opción es [Resend desde una Edge Function](https://supabase.com/docs/guides/functions/examples/send-emails) con remitente autorizado y [claves de idempotencia](https://resend.com/docs/dashboard/emails/idempotency-keys). Verificar disponibilidad del proveedor, credenciales, dominio y costos antes de habilitar el envío externo. Mantener secretos del proveedor únicamente en el servidor. Identificar por separado cola creada, mensaje aceptado y recepción demostrada.
- Permisos. Limitar la ejecución de las funciones por perfil. Preferir funciones con derechos del invocador. Si una operación interna exige privilegios adicionales, aislarla en un esquema privado con permisos mínimos y validación explícita del actor. Seguir las [recomendaciones de Supabase](https://supabase.com/docs/guides/database/functions). El cliente no puede elegir un destinatario arbitrario ni iniciar el procesamiento administrativo de toda la cola.

## Autorización y consistencia

- Activar RLS en las tablas expuestas y conceder únicamente los permisos necesarios. Restringir la escritura de permisos, identidad y versiones mediante privilegios, políticas y validación del servidor.
- Impedir que una cuenta sin sesión, un estudiante o un organizador ajeno editen una actividad del titular. Verificar que un usuario premium sin habilitación tampoco publique.
- Verificar en la base las condiciones de inscripción. Usar unicidad por evento y usuario para evitar duplicados. El límite es obligatorio. Asignar el último cupo en una transacción y simular solicitudes simultáneas.
- Al reintentar un alta tras un corte, usar la misma identidad local y comprobar si ya fue aceptada. Un cambio de cuenta nunca debe transferir pendientes a otro usuario.
- Reservar claves privilegiadas para entornos controlados. Excluir credenciales, tokens y datos personales de ejemplos, capturas y registros.

## Qué presentar al profesor

Conservar una secuencia de peticiones y respuestas saneadas que demuestre el CRUD, una denegación de permisos y una inscripción repetida. Relacionar cada petición con su pantalla, el caso P03 o P15 y la prueba automatizada. Para R9, adjuntar la comparación de consultas del caso P13. Las pruebas se encuentran [en el plan de verificación](03-PLAN-PRUEBAS.md).

## Referencias técnicas

- [Supabase Auth y React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native) · [API de datos de Supabase](https://supabase.com/docs/guides/api) · [Claves del proyecto](https://supabase.com/docs/guides/getting-started/api-keys).
- [Permisos y RLS](https://supabase.com/docs/guides/api/securing-your-api) · [Seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Pruebas de PostgreSQL](https://supabase.com/docs/guides/database/testing).
- [Tablas y filtros de PostgREST](https://docs.postgrest.org/en/stable/references/api/tables_views.html) · [Representación de filas modificadas](https://docs.postgrest.org/en/stable/references/api/preferences.html).
