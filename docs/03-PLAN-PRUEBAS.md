# 03 · Plan de pruebas y evidencias

**Alcance confirmado** · Aplicación móvil de actividades universitarias, talleres y charlas. Los resultados de la evaluación anterior no se heredan.

## H05.01 · F10/P11 · verificación parcial; REST P11 pendiente

- Preferencias y resumen premium están implementados en `public.perfiles.preferencias` y `public.resumen_premium`; la función comprueba `public.permisos.premium` y RLS de asistencia.
- Evidencia previa válida: `NODE_ENV=test npm run typecheck` PASS, `NODE_ENV=test npm run lint` PASS y Jest focal (`tests/profile.test.tsx`, `tests/screens.test.tsx`) PASS, 2 suites y 31/31 pruebas. No se repitieron porque el código no cambió.
- Historial: el stack previo informó `exec format error`, pero no se halló en los logs conservados ni se reprodujo en H06.01; la causa no está confirmada. La prueba focal `h05_premium.test.sql` se invocó dos veces en una transacción sintética, ambas con exit 0; el CLI reportó “All tests successful”, sin conteo de assertions. El REST focal `npm run test:h05:rest` sigue pendiente: requiere `HostIp=127.0.0.1`, pero Docker publicó 0.0.0.0/[::]. El stack temporal fue detenido sin borrar volúmenes. [Evidencia H06.01](evidencias/h06/h06.01-supabase-recovery.txt).
- No hubo runtime Android ni compilación nativa para H05.01. [Evidencia y límites](evidencias/h05/p11-preferencias-premium.txt). H05.02–H05.05 se registran aparte; H05.06 se documenta abajo.

## H05.02 · F03/P04 · recordatorios locales

- Reutiliza `public.perfiles.preferencias`: solo programa eventos publicados con inscripción confirmada, a `inicio - anticipacion_minutos`.
- Solicita permiso al activar. Si se deniega, no guarda `recordatorios_activos=true`; revocación cancela los avisos. Reconciliación al cargar/actualizar la agenda evita duplicados, ajusta horarios y limpia avisos al cerrar sesión. El título y el cuerpo de cada notificación son genéricos; no revelan la actividad.
- Solo notificaciones locales. `expo-notifications` `~58.1.12`; el plugin de `app.json` deshabilita notificaciones remotas.
- `NODE_ENV=test npm test -- --runInBand tests/local-reminders.test.ts tests/profile.test.tsx tests/screens.test.tsx`: 3 suites, 42/42 pruebas PASS. `NODE_ENV=test npm run typecheck`, `NODE_ENV=test npm run lint` y parseo JSON de `app.json`: PASS.
- Las pruebas simulan Expo Notifications. No hubo build ni runtime Android/iOS; la entrega y los permisos del sistema operativo siguen sin validar. Véase [evidencia](evidencias/h05/p04-recordatorios-locales.txt).

## H05.03 · F04/F05/F06 · calendario nativo y agenda privada

- F04/P05: añade actividades publicadas al calendario elegido. El vínculo local por UID y actividad hace que la acción siguiente actualice la misma entrada, sin buscar otros datos personales del calendario.
- F05/P06: al importar, solicita acceso, permite elegir calendario y mes, consulta solo ese calendario/rango y guarda únicamente la entrada seleccionada en la agenda privada de SecureStore. El registro queda separado por UID y no se envía al backend.
- F06: conserva fechas, `timeZone`, `endTimeZone` y `allDay`; la presentación convierte por zona y respeta el día local. La prueba cubre fecha, zona y día completo.
- `expo-calendar` `~58.0.8`, instalado por `expo install` para SDK 58. Se usan las APIs Calendar Next; las APIs `*Async` legacy se consideran no funcionales en SDK 58.
- `NODE_ENV=test npm test -- --runInBand tests/calendar.test.ts tests/calendar-ui.test.tsx tests/screens.test.tsx`: 3 suites, 38/38 PASS. `NODE_ENV=test npm run typecheck`, `NODE_ENV=test npm run lint` y parseo JSON de `app.json`: PASS.
- Pruebas simuladas de Calendar/SecureStore; no se ejecutó runtime nativo ni se probaron permisos o eventos reales. [Evidencia](evidencias/h05/p05-p06-calendario.txt).

## H05.04 · F11/P12/P13 · geocodificación externa y recomendaciones

- API elegida: Open-Meteo Geocoding. Devuelve matches de ciudad/región, coordenadas, país, zona horaria y feature code; no es una búsqueda de recintos. La ficha solo envía `sede` pública, nunca título, descripción, UID, asistentes ni credenciales.
- Recomendaciones similares: datos publicados de la app, filtrados por tipo y ordenados por sede/lugar. No se envían a terceros.
- Cliente tipado separado de UI; Zod, timeout 8 s, límite 1 req/s, caché de 6 h (resultado) y 30 min (vacío), deduplicación en vuelo, errores HTTP/red/schema explícitos y retry manual.
- P12 focal: `NODE_ENV=test npm test -- --runInBand tests/places.test.ts tests/places-ui.test.tsx tests/recommendations.test.ts tests/screens.test.tsx` · 4 suites/45/45 PASS. Incluye carga/error/vacío/retry, respuestas inválidas, HTTP 429/503, timeout, caché y recomendaciones. TypeScript, ESLint y `app.json` JSON PASS.
- P12 real: un smoke HTTP 200 de `Santiago, Chile` devolvió tres resultados; muestra anonimizada en [evidencia](evidencias/h05/p12-p13-external-api.txt).
- P13 real de cliente: 5 consultas sin caché frente a 5 con caché; 5→1 requests, 2120→424 bytes de payload y respuesta equivalente. Tiempos y resolución del reloj están en la evidencia. No es medición visual ni runtime móvil; P13 end-to-end permanece parcial.
- Límite del proveedor: solo uso no comercial, hasta 10.000 requests/día, 5.000/hora, 600/min; registra IP/URL según sus términos y no ofrece SLA. La URL está aislada en el cliente, pero no hay proxy ni cambio de proveedor sin nueva versión. No contratar ni habilitar uso comercial.

## H05.06 · F13/P07/P11/P15 · auditoría estática y correcciones focales

- Revisión estática de autenticación, permisos, premium/RLS, aislamiento UID, SQLCipher/SecureStore, datos externos y Share. No se encontró otro bypass de autorización demostrable. Se reutilizan pruebas REST/pgTAP H01–H03, C03/P09–P10 H04 y evidencia H05; no se repiten checks no afectados.
- Correcciones focales: error de cierre de sesión ya no bloquea `signOut`; notificación P04 genérica; errores de importación/calendario visibles dentro del modal; anuncios iOS añadidos a `Message`/`Status`; éxito/cancelación con rol `status`; estado de lugares anunciado; foco inicial/retorno en cambio de acceso, confirmaciones, calendarios y Share; controles de asistencia y QR con nombres únicos; filtros exponen `expanded`; preferencias/resumen conservan controles durante revalidación.
- Jest focal: `NODE_ENV=test npm test -- --runInBand tests/local-reminders.test.ts tests/calendar-ui.test.tsx tests/screens.test.tsx tests/attendance-control.test.tsx tests/profile.test.tsx tests/places-ui.test.tsx tests/event-share.test.tsx` · 7 suites/59 pruebas PASS. `NODE_ENV=test npm run typecheck` PASS; `NODE_ENV=test npm run lint` PASS.
- Revisión estática de contraste sRGB: ink/white 14.71:1, muted/paper 6.46:1, blue/white 7.51:1, teal/white 6.68:1, red/paper 6.49:1, line/paper 3.39:1. Botones comparten mínimo 50 dp y campos 52 dp; no se encontraron overrides que deshabiliten el escalado nativo; la tarjeta de actividad se reordena sobre fontScale 1.3.
- P07 continúa parcial. Evidencia Android previa de H01/H02 cubre tareas acotadas con Tab/Enter, texto al 135% y un recorrido TalkBack; no acredita el conjunto actual ni H05. No se probaron en dispositivo VoiceOver, locución actualizada, foco real, vista de bloqueo, hoja Share, calendario/cámara/ubicación/permisos.
- P11 H05.01 sigue parcial: pgTAP focal reportó exit 0 en H06.01; REST `npm run test:h05:rest` permanece pendiente porque el stack Docker publica 0.0.0.0/[::] y el script exige loopback. El bloqueo previo `exec format error` no se reprodujo y su causa no se confirmó. La transmisión de coordenadas por `Location.reverseGeocodeAsync` sigue sin verificar. Véase [evidencia H06.01](evidencias/h06/h06.01-supabase-recovery.txt).

## H05.07 · Cierre consolidado H05.01–H05.06

- Validación final solicitada: suite Jest completa 15 suites/115 PASS; TypeScript y ESLint PASS. `app.json` parseado después de consolidar el plugin Expo Calendar.
- Revisión `origin/main...h05/complementarias`: dependencias Expo Calendar/Notifications corresponden a H05.02/H05.03; se eliminó una entrada duplicada de `expo-calendar` en `app.json`. No se encontraron rutas de secretos, datos de bases, binarios de build ni patrones de credenciales de alto riesgo.
- Los resultados detallados y la matriz F10–F13 están en [evidencia de cierre](evidencias/h05/h05.07-cierre.txt). No repite pruebas históricas ni afirma validación nativa.
- Se conservan limitaciones: H05.01/P11 pgTAP/REST bloqueado por Docker; P07 parcial; P13 end-to-end, Share/calendario/permisos nativos H05 e iOS H04 pendientes. PR #2 integró H05 posteriormente en H06.00; H06.01 no iniciado.

## H06.02 · Consolidación de validación F01–F13/P01–P15

- La matriz [F01–F13/P01–P15](evidencias/h06/matriz-h06.02-f01-f13-p01-p15.txt) consolida implementación, plataforma, ejecución, resultado, evidencia y límites. No suma resultados repetidos.
- Evidencia reutilizada: Jest 15 suites/115 PASS, TypeScript/ESLint/diff-check H05.07; P09/P10 Android H04; otros runtimes anteriores con su alcance indicado.
- Runtime nativo Supabase loopback: CLI local 3.7.0 solo expone `supabase start` para stack local Docker; no hay `postgres` nativo en PATH y Docker publica 0.0.0.0/[::]. No se habilitó runtime alternativo, no se cambió firewall ni se repitió REST P11. P11 REST permanece pendiente.
- H06.02 queda parcialmente consolidado; no iniciar H06.03 hasta autorización.

## H06.03 · R9/P07/P08/R7 · consolidación de evidencia existente

- P13 reutiliza el benchmark real de H05.04 (`docs/evidencias/h05/p12-p13-external-api.txt`): caché fría 5 requests/2120 B frente a 1 request/424 B con cache hit; equivalencia verdadera. Latencias Node registradas; no es mobile e2e. No se repitió la API.
- Contraste, áreas táctiles, fontScale, foco, roles, mensajes y denegaciones se consolidan desde H05.06; P07 sigue parcial. No se realizaron participantes/usability study (P08) ni pruebas nativas H06.03.
- F14/F15/P16/P17 reutilizan evidencia física H03 y AVD Android 16/API 36.1 más Expo Go/APK debug/Metro (detalles, permisos, límites y enlaces en [evidencia H06.03](evidencias/h06/h06.03-rendimiento-accesibilidad-perifericos.txt)). No repetir QR/GPS/permisos ya acreditados.

## H04 Persistencia y recuperación · F01–F07 integrados en Android; iOS nativo pendiente

**24-12-2026 · H04 autorizado (estado previo al merge); C02 7/7 y C03 7/7.** El código publicado en `h04/ci-maestro` hasta `e15e87c615` configura SQLCipher y separa cache/outbox por UID. P09/P10 reales pasaron en Android/REST aislado; G03/G04 locales pasaron. C03 verificó el archivo cifrado y el rechazo de SQLite sin clave; [evidencia raw](evidencias/h04/c03-sqlcipher.txt). La Release aprobada quedó reinstalada. H04 sigue sin fusionarse a `main`; C04–C07 se revisaron y documentaron.
- **F01–F04 · correcciones verificadas.** [Evidencia](evidencias/h04/f01-f04-corrections.txt): recuperación/descarte explícito sin snapshot, rebase create→update con versión del mismo propietario, errores 500/503 pendientes y rechazo 422 diferenciado; instalador Maestro CLI `2.13.0` fijado por SHA-256 oficial. No se inició workflow macOS.
- **Revisión P1 del diferencial.** [Evidencia y regresiones](evidencias/h04/review-p1-followups.txt): base de editor obsoleta mantiene conflicto sin PATCH; respuesta remota v1 no pisa caché v2 ni vuelve a la UI como estado actual; HTTP 503 en listados sirve la agenda cacheada.

- **C03 SQLCipher raw · 7/7.** El tercer build local `c03Diagnostic` usó `RelWithDebInfo`, SQLCipher y bundle incorporado, sin atributo `android:debuggable` fuente ni desactivar Lint global. El snapshot detenido de DB/WAL/SHM coincidió byte a byte con origen; cabecera SQLite y sentinelas sintéticos no aparecieron en claro. SQLite convencional rechazó la consulta read-only con código 26. La aserción de lectura de la app pasó; el flujo Maestro terminó con código 1 únicamente en un paso final de limpieza que no encontró **Cerrar sesión**. No se cuenta el flujo completo como aprobado.
- **C04–F06 · Validación final.** Se reutilizaron typecheck/lint y los resultados REST/pgTAP por hito; tras F01–F04 y los hallazgos P1, `NODE_ENV=test npm run typecheck`, `npm run lint` y el conjunto focal de cinco suites pasaron 47/47. No se repitieron build Android, SQLCipher ni pruebas físicas. No hay migración H04 nueva; no se repitió pgTAP.

- **Baseline C04 anterior a F01–F04.** `npm run typecheck` y `npm run lint` aprobaron. `npm test -- --runInBand tests/offline-sync.test.ts tests/screens.test.tsx tests/attendance-control.test.tsx`: 3 suites, 32/32 pruebas en esa ejecución. Cubre reinicio del servicio con outbox persistente, acuse perdido sin duplicar creación/edición, conflicto de versión, conservar/rebasar, descartar, aislamiento de cuenta y permiso revocado. Los dobles API/almacenamiento usan datos sintéticos; no acreditan corte de red real ni escritura y reapertura de una actividad/outbox SQLite en el dispositivo.
- **P09/P10 reales en Android/REST.** AVD y stack H04 aislado. P09 guardó una edición sin API, sobrevivió a force-stop/reapertura, quedó pendiente y sincronizó una sola vez (v1→v2); un segundo ciclo de reconexión no cambió la fila. P10 usó una segunda sesión Auth de la misma cuenta titular: el servidor pasó v2→v3, la app conservó su edición antigua y mostró el conflicto; **Conservar mi edición y volver a intentar** rebasó y confirmó v4. [Resultado](evidencias/h04/p09-p10.txt) · [P09 pendiente](evidencias/h04/p09-offline-pending.png) · [P09 confirmado](evidencias/h04/p09-confirmed.png) · [P10 conflicto](evidencias/h04/p10-conflict.png) · [resolución](evidencias/h04/p10-resolution.png) · [P10 confirmado](evidencias/h04/p10-resolved.png).
- **iOS parcial.** Export JS (1704 módulos) y prebuild/autolinking en Linux aislado pasaron; `Podfile.properties.json` conserva `expo.sqlite.useSQLCipher=true` y resuelve `ExpoSQLite`/`ExpoSecureStore`. [Evidencia](evidencias/h04/ios-export.txt). No hubo `pod install`, build ni runtime de SQLCipher, Keychain/Auth o P09/P10. Este host Windows no tiene Xcode, simulador ni dispositivo Apple.
- **Compatibilidad Expo.** `npx expo install --check` señaló versiones patch anteriores de Expo, Linking, Router y Jest Expo. Se instalaron los módulos SDK 58 requeridos para H04; no se actualizaron esos paquetes ajenos al hito.
- **G01 CI iOS bloqueado.** Cuatro despachos manuales `workflow_dispatch` en `xcode-27`: dos llegaron al script (el primero se corrigió; el segundo terminó con código 127 en el tramo de instalación/verificación de Maestro sin exponer el comando hijo), y dos no recibieron runner (`runner_id=0`, cero pasos) y fueron cancelados por GitHub a los 15 minutos. No se ejecutó build iOS. Se evaluó `macos-26-intel`, pero se descartó: su Xcode 26.6 solo ofrece iOS 26.5 y el runtime nativo Supabase no soporta Intel. [Evidencia y fuentes](evidencias/h04/ci-runners.txt).
- H01/H03 y sus volúmenes se conservaron. G01 CI iOS sigue bloqueado; G02–G04 Android local se completaron. F01–F07 se cerraron en Android; PR #1 se integró en `main` con commit `17d7f86`. La validación nativa iOS H04 sigue pendiente; H05.01 está en la rama local `h05/complementarias` con P11 parcial; H05.02/H06 no iniciados.

## H03 Asistencia y periféricos

**24-12-2026, Santiago · H03 cerrado con límites en `main` (`879a42e`); revisión del equipo aprobada.** El usuario principal aprobó el funcionamiento al 100% y confirmó GPS y lectura óptica QR en Android/iOS; también confirmó revocación/restauración de Cámara en iOS. En la última prueba de permisos no se escaneó QR; el backend no distingue plataforma. H04 se autorizó después. P09/P10 de H04 se verificaron posteriormente y se documentan aparte; no amplían la validación H03.

### Servicio y seguridad

- **P15, P21–P23 y P25 · pgTAP.** [81/81 aserciones aprobadas](evidencias/h03/pgtap.txt). La [prueba SQL](../supabase/tests/database/asistencia.test.sql) verifica titular y rol, inscripciones confirmadas, QR inválido, ajeno, revocado o de espera, cancelación, RLS, marca única y cierre exacto a las 17:30 y 19:30.
- **P22/P23 · REST.** [`npm run test:asistencia`](evidencias/h03/rest.txt) prueba emisión de credencial, rechazo entre eventos y roles, marcas QR/manual concurrentes y conservación de la primera marca; limpieza de identidades y eventos sintéticos verificada. Código en [asistencia.mjs](../scripts/asistencia.mjs).
- **Aislamiento obligatorio para repetir P22/P23.** Definir `AGENDA_H03_RUN_ID` (UUID v4), `AGENDA_H03_DB_CONTAINER=h03-local-<8 caracteres>-db`, `AGENDA_H03_API_CONTAINER=h03-local-<8 caracteres>-<servicio>`, `AGENDA_H03_NETWORK=h03-local-<8 caracteres>`, `AGENDA_H03_API_URL=http://127.0.0.1:<puerto>` y `AGENDA_H03_ENV_FILE` separado de `.env.local`. La prevalidación exige la etiqueta `cl.agendauniversitaria.review=h03` y el UUID `cl.agendauniversitaria.run`, red exclusiva, PostgreSQL en tmpfs sin puerto publicado, contenedores AutoRemove sin volúmenes ni bind mounts y puertos publicados solo en `127.0.0.1`. Sin el stack completo, la prueba se detiene antes de Auth, REST o SQL.
- **Regresión inicial del cliente.** `npm run typecheck`, `npm run lint` y `npm test -- tests/model.test.ts tests/screens.test.tsx`: 39/39 pruebas.
- **Regresión de fixes H03.** `npm test -- tests/campus-location.test.tsx tests/attendance-control.test.tsx tests/screens.test.tsx`: 3 suites, 26/26 pruebas; `npm run typecheck` y `npm run lint` aprobados. Cubre localidad aproximada, timeout/reintento/respuestas obsoletas, etiquetas accesibles y permiso actual de cámara. Son regresiones UI con mocks; no se repitieron físicamente después de los fixes.

### P16 · validación física y límites posteriores a los fixes

Se mantienen las verificaciones del AVD: cámara denegada con alternativa manual; GPS denegado con sede editable; permiso concedido con geocodificación agotada a 30 segundos.

- [Cámara denegada y lista manual](evidencias/h03/camara-denegada-lista-manual.png) · [confirmación](evidencias/h03/confirmacion-asistencia-manual.png) · [marca manual registrada](evidencias/h03/asistencia-manual-registrada.png).
- [GPS denegado](evidencias/h03/gps-denegado.png) · [espera agotada](evidencias/h03/gps-tiempo-agotado.png) · [sede escrita manualmente](evidencias/h03/ubicacion-manual-editable.png).
- **GPS y permisos físicos (versión anterior).** El usuario confirmó en Android e iOS que la sugerencia coincidía con su ubicación; la versión anterior fue demasiado precisa. No se retuvo ni publicó una dirección.
- **AVD tras los fixes.** La geocodificación agotó 30 segundos; el mensaje de timeout apareció y el botón quedó habilitado. Un segundo intento comenzó, pero no se obtuvo una sugerencia en el AVD. En Cámara, revocar desde Ajustes evitó abrir la vista previa; la alternativa de Ajustes/manual apareció y, al restaurar el permiso, se abrió la vista previa. El fixture no tenía inscripciones confirmadas, por lo que no se ejecutó una marca manual.
- **iOS físico tras los fixes (confirmación del usuario principal).** La sugerencia muestra solo ciudad/distrito/región; la revocación y restauración de Cámara funcionaron. El usuario también confirma lectura óptica QR en iOS en una prueba separada; no se escaneó QR durante esta comprobación de permisos. No se retuvo dirección ni captura.
- **QR físico.** El usuario principal confirmó lectura óptica en Android e iOS y asistencia en ambas plataformas. Consulta de solo lectura al backend H03: `event_match=1`, `attendance_rows=1`, `qr_rows=1`, `method=qr`; la consulta no identifica plataforma. No se escaneó QR en la última verificación de permisos.
- **Evidencia y privacidad.** [Registro P16 físico](evidencias/h03/p16-fisico-20261224.txt) y [revisión H03](evidencias/h03/informe-revision-h03-20261224.md). No se conservan capturas físicas ni direcciones precisas; el QR personal tampoco se copia al repositorio. La lectura óptica física quedó confirmada en Android, no en iOS.


## H02 Reservas y espera

**23-12-2026, Santiago · H02 local sobre `9f8ec64`, versión 0.1.0.** Windows, Node.js 24.19.0, Docker 29.10.1 y Supabase local con PostgreSQL 17.12, PostgREST 16.8 y Mailpit 1.31.3. Se aplicaron ambas migraciones a una base en memoria, sin montar el volumen de revisión. Solo datos sintéticos y conexiones locales. Los extractos REST emplean UTC.

### Pruebas de servicio

| Caso y alcance | Comprobación | Evidencia |
|---|---|---|
| P02, P15 y P18 · Aprobados para reservas | Dos sesiones solicitaron simultáneamente un cupo con consentimiento: una confirmada y otra en espera. Repetir la ganadora conservó una fila. Se rechazaron el acceso anónimo, la inscripción por otra persona y la escritura directa. Cada sesión leyó solo su propia inscripción. | [Peticiones y conteos](evidencias/h02/rest.txt) · [Prueba ejecutable](../scripts/reservas.mjs) |
| P19 y P20 · Aprobados sin QR | El primer turno recibió la reserva. Otra cuenta no pudo aceptarla ni saltarse la fila. Repetir aceptación o retiro no duplicó efectos. Una oferta de las 16:10 admitió la respuesta a las 17:09:59; en otro taller se rechazó a las 17:10 exactas. Diego obtuvo el turno hasta las 17:30. Una oferta antigua no aceptó una nueva. | [Reloj de prueba y casos SQL](../supabase/tests/database/reservas.test.sql) · [91 comprobaciones](evidencias/h02/pgtap.txt) |
| P21 · Aprobado para el cierre de reservas | Taller a las 18:00. A las 17:29:59 se admitieron inscripción, retiro y aceptación. A las 17:30 se rechazaron las tres. El cierre terminó las ofertas y la espera sin quitar confirmaciones. No se evaluó el control de asistencia. | [Resultados P21](evidencias/h02/pgtap.txt) |
| P24 · Aprobado en local | Se simuló fallo antes del envío y pérdida del acuse después de la entrega. Dos intentos simultáneos no duplicaron la entrega. Hubo un mensaje por destinatario, con sala y plazo, y ninguno para la oferta vencida o cancelada antes del despacho. Leer no confirmó. | [Resultados REST](evidencias/h02/rest.txt) · [Correo recibido](evidencias/h02/correo.png) |
| P20 y P24 · Aprobados sin cliente | Con cero sesiones y una oferta sintética cuyo plazo se adelantó a las 21:18:07, la ejecución real de las 21:19:00 descartó el aviso y ofreció el cupo al siguiente turno. El proceso local entregó el nuevo mensaje una vez. | [Cron y estados de la cola](evidencias/h02/cron.txt) |
| P25 · Aprobado para reservas | Se rechazó reducir el aforo por debajo de las confirmaciones y ofertas. Dos nuevos cupos atendieron los dos primeros turnos. Adelantar el inicio acortó el plazo; retrasarlo no lo amplió. La cancelación invalidó las ofertas sin promover a nadie. | [Resultados P25](evidencias/h02/pgtap.txt) |

### Recorrido en Android

Emulador Android 16, API 36.1, 900 × 2000 px, 400 dpi. APK de depuración 0.1.0 con el JavaScript de H02 servido por Metro; no se generó otra APK. Dos talleres de un cupo publicados por REST con la sesión habilitada.

- **P02 y P15.** Se comprobó la [agenda vacía](evidencias/h02/interfaz/vacia.png), el [último cupo](evidencias/h02/interfaz/explorar.png), la [ficha](evidencias/h02/interfaz/ficha.png), la [confirmación](evidencias/h02/interfaz/confirmada.png) y [Mi agenda](evidencias/h02/interfaz/mi-agenda.png). Al [confirmar el retiro](evidencias/h02/interfaz/retiro.png), el segundo organizador recibió el turno en una actividad ajena. Al [titular](evidencias/h02/interfaz/titular.png) no se le ofreció inscribirse.
- **P18 · Expo Go 58.0.7.** En «Taller de podcast» había [un cupo al abrir](evidencias/h02/interfaz/antes-ultimo.png). Otra sesión lo tomó. Al pulsar Inscribirme apareció la [opción de esperar](evidencias/h02/interfaz/consentimiento.png); PostgreSQL aún tenía una sola fila. Solo al elegir la opción se asignó el [primer turno](evidencias/h02/interfaz/lista.png).
- **P19 y P24.** La estudiante volvió a la [fila](evidencias/h02/interfaz/fila-135.png) y vio [su posición](evidencias/h02/interfaz/turno-135.png). Mientras la app estaba en segundo plano se liberó el cupo. Al [volver](evidencias/h02/interfaz/primer-plano-135.png), la app indicó el mismo límite que el [correo de Mailpit](evidencias/h02/correo.png): 22:12:54 del 23 de diciembre. Volver sin cambios conservó la oferta. [Confirmar el rechazo](evidencias/h02/interfaz/rechazar-135.png) la trasladó al [historial](evidencias/h02/interfaz/rechazo-135.png). Se probó salir de la fila y volver a entrar.
- **P20.** Para probar la actualización automática se acortó a 11 segundos una oferta en la base aislada, antes de consultarla. Pasó de [pendiente](evidencias/h02/interfaz/antes-vencer-135.png) a [vencida](evidencias/h02/interfaz/vencida-135.png) sin pulsar Actualizar. La hora completa y la frontera exacta se probaron por separado con pgTAP.
- **P10 y P25.** Tras aceptar otra oferta, Actualizar reflejó [B-305](evidencias/h02/interfaz/nueva-sala.png). La cancelación con una confirmación y una espera conservó las dos filas como canceladas y retiró el taller de Explorar. Se consultó el [motivo](evidencias/h02/interfaz/motivo.png) desde la ficha y el [historial](evidencias/h02/interfaz/historial.png).

### Accesibilidad y regresión

**P07 parcial y P17 Android.** Se verificó el [aviso al entrar](evidencias/h02/interfaz/entrada-oferta.png), la [oferta prioritaria](evidencias/h02/interfaz/oferta.png) y el recorrido Actualizar → ficha → [Aceptar cupo al 135 %](evidencias/h02/interfaz/tab-135.png) → Rechazar oferta. La actualización por segundo impedía que UI Automator estabilizara la pantalla (`could not get idle state`). El contador pasa a minutos y conserva la fecha límite con segundos. Tras el ajuste, se leyó el árbol y se operaron ambos controles. Con TalkBack 16.0.0.777931756 el [foco llegó a Aceptar cupo](evidencias/h02/interfaz/tb-accion.png); Enter confirmó y PostgreSQL mostró una sola confirmación. Tab y Enter se enviaron por ADB. Sin prueba de teclado físico ni de locución en español.

Contraste calculado en sRGB: tiempo restante sobre blanco 6,68:1; texto principal sobre blanco 14,71:1; botón azul con texto blanco 7,51:1; aviso de error sobre fondo claro 6,49:1. Muestra de estados, no certificación de accesibilidad.

**Regresión.** `npm run typecheck` y `npm run lint` sin errores. [Modelo](../tests/model.test.ts) y [pantallas](../tests/screens.test.tsx): 39/39 con Jest. pgTAP 1.3.3 ejecutado con `psql`: H01 100/100 y H02 91/91. `npm run test:rest` y `npm run test:reservas` aprobados. El adaptador de Mailpit se comprobó con `npm run correo -- --una-vez`. Sin entrega externa, red desconectada real, iOS ni dispositivo físico. QR y asistencia corresponden a H03; P09 y P13 siguen pendientes.

## Evidencia anterior de H01

## Aforo y accesibilidad en Android

**23 de diciembre de 2026 · H01 sobre `34ef710` · P01 aprobado para el editor y P07 parcial.** Android 16 (API 36.1), emulador de 900 × 2000 px a 400 dpi, APK de depuración con Metro y Supabase local aislado. Se usaron cuentas sintéticas y una base en memoria, sin montar el volumen de la demostración.

- **Primer error.** Al guardar sin [título](evidencias/h01/interfaz/error-titulo.png), el editor mostró el mensaje y enfocó el campo. Al revisar y corregir cada dato, el recorrido siguió por tipo, descripción, sede, sala, inicio, término y aforo. En los selectores se comprobó que la opción y el mensaje quedaran visibles, no que Android les asignara el foco de escritura.
- **Aforo.** Antes, al abrirse Gboard, la barra inferior ocultaba la indicación. Ahora el mensaje sustituye la ayuda encima del campo. Desde el inicio del formulario, una pulsación en **Revisar publicación** llevó al [aforo vacío](evidencias/h01/interfaz/aforo-vacio.png) y abrió el teclado numérico. Quedaron 22 dp entre el campo y el final del área desplazable tanto con texto normal como [al 135 %](evidencias/h01/interfaz/aforo-grande.png). Se repitió el caso normal en Expo Go 58.0.7.
- **Datos conservados.** Se guardó «Git en equipo» como borrador sin aforo. Cero impidió guardar y [un valor excesivo](evidencias/h01/interfaz/aforo-exceso.png) impidió revisar, sin mostrar el límite técnico como instrucción. Tras indicar 20 cupos, la revisión conservó B-204 y el horario de 18:30 a 20:00. PostgreSQL mantuvo la versión 1 sin aforo hasta confirmar. La publicación quedó en versión 2 con 20 cupos. En «Taller de podcast» se repitió el ajuste de [29 a 31 y luego a 30 cupos](evidencias/h01/interfaz/programacion.png).
- **Teclado antes de la corrección.** Tab alcanzaba [Revisar publicación](evidencias/h01/interfaz/teclado-revision.png) y la [tarjeta de estudiante](evidencias/h01/interfaz/teclado-agenda.png), pero Gboard podía permanecer visible o volver a abrirse. En la [revisión al 135 %](evidencias/h01/interfaz/revision-grande.png) también se cortaba «universitaria» dentro de la palabra.
- **TalkBack 16.0.0.777931756.** Con exploración táctil activa, el marco verde coincidió con el [campo Aforo](evidencias/h01/interfaz/lector-aforo.png). Tras introducir 30, ocultar Gboard y revisar con Tab y Enter, el foco llegó a [Volver a editar](evidencias/h01/interfaz/lector-revision.png). La versión 1 siguió sin aforo en la base. En la cuenta de estudiante se observó el foco en la [tarjeta](evidencias/h01/interfaz/lector-agenda.png), [Volver a la agenda](evidencias/h01/interfaz/lector-ficha.png) y Actualizar ficha. Se restauraron escala y servicios de accesibilidad.
- **Contraste.** Se comprobaron los colores en las capturas y se calculó la relación de luminancias sRGB. Sobre el fondo del editor: texto principal 13,62:1, ayuda 6,46:1, error 6,49:1, contorno azul de foco 6,95:1 y borde del campo 3,39:1. Texto blanco sobre botón azul: 7,51:1.
- **Pruebas automatizadas.** `npm run typecheck` y `npm run lint` sin errores. `npm test -- tests/model.test.ts tests/screens.test.tsx`: 34/34 aprobadas. La posición del mensaje y del teclado se comprobó en el emulador, no con Jest.

## Navegación con Tab y texto ampliado

**23 de diciembre de 2026 · H01 · F07 · R4–R6 · P07 parcial.** Repetición en Android 16 con el mismo tamaño de pantalla, teclas enviadas por ADB, Gboard 15.9.1 y datos sintéticos en memoria.

- **Encabezado.** En la revisión [al 100 %](evidencias/h01/interfaz/tab-resumen-100.png) y [al 135 %](evidencias/h01/interfaz/tab-resumen-135.png) se leyó «Agenda universitaria» en una sola línea debajo de **Volver a editar**. También se comprobó **Revisar cambios** en una actividad publicada.
- **Escritura y botones.** Tab mantuvo Gboard abierto entre correo y contraseña y entre descripción, sede y sala. Lo cerró al pasar a un botón. Tras ocultarlo con Atrás en Título, Tab llegó a Taller sin reabrirlo. En un borrador se pasó de Aforo a Aumentar aforo, Guardar borrador y [Revisar publicación](evidencias/h01/interfaz/tab-acciones-135.png) sin teclado en pantalla. Al editar una publicación, Tab salió de [Aforo](evidencias/h01/interfaz/tab-aforo-135.png) y alcanzó Revisar cambios sin ofrecer guardar un borrador.
- **Revisión.** Tanto Enter como un toque dejaron el foco en **Volver a editar**. Tab pasó a **Confirmar publicación**. La versión 1 siguió sin aforo hasta confirmar; solo entonces pasó a versión 2 con 20 cupos. Con TalkBack se observó el [marco verde en Volver a editar](evidencias/h01/interfaz/tab-lector-135.png) y después en la confirmación. En Expo Go 58.0.7 se repitió la revisión de cambios sin guardar.
- **Agenda.** Al entrar, el foco quedó en **Buscar y filtrar**. Tab alcanzó Actualizar, la [tarjeta](evidencias/h01/interfaz/tab-agenda-100.png) y Cerrar sesión. Enter abrió la ficha y Atrás volvió a la agenda. Se buscó «Git» mediante toque y Enter. Tab pasó al [filtro Taller](evidencias/h01/interfaz/tab-busqueda-135.png) sin reabrir Gboard ni perder el texto.
- **Verificación.** `npm run typecheck` y `npm run lint` sin errores. `npm test -- tests/screens.test.tsx`: 18/18 aprobadas. El ajuste de líneas, la posición del foco y la visibilidad del teclado se comprobaron en Android.

**Límites de P07.** En arranques limpios, Aforo abrió el teclado numérico al 100 % y al 135 %. En una sesión prolongada Gboard mostró letras tanto en Aforo como en el selector de hora del Reloj de Android, aunque ambos solicitaron entrada numérica (`inputType=0x2`). La app impidió revisar con una letra y aceptó la corrección a 20. El lector solo informó voz `en_US`. No se verificaron locución en español, uso sin vista, teclado físico ni iOS. No se certifica conformidad WCAG.

## Interfaz de H01

Revisión posterior al checkpoint `85fcac4`. Android 16 (36.1), 900 × 2000 px a 400 dpi. La prueba usó una instancia local aislada de Supabase y cuentas sintéticas, no las contraseñas de la demostración.

- **P11 · Acceso.** Desde la [portada](evidencias/h01/interfaz/acceso.png) se abrieron el [registro de estudiante](evidencias/h01/interfaz/registro.png) y la [solicitud del código](evidencias/h01/interfaz/recuperar.png). Se recibió el [correo en Mailpit](evidencias/h01/interfaz/correo.png) con el nombre de la aplicación. La captura oculta el código. En el [segundo paso](evidencias/h01/interfaz/codigo.png) se cambió la contraseña y se inició sesión con la nueva.
- **P07 · Teclado y texto ampliado.** Con Gboard abierto, el botón **Cambiar contraseña** quedó completo, con 86 dp libres debajo en tamaño normal y 88,4 dp [con texto al 135 %](evidencias/h01/interfaz/teclado-grande.png). Tab pasó del campo de contraseña al botón. La prueba no acredita una tarea completa con TalkBack ni con teclado físico.
- **P07 y P15 · Listas vacías.** Se distinguieron [Explorar](evidencias/h01/interfaz/explorar.png), [Mis eventos](evidencias/h01/interfaz/mis-eventos.png) y la [agenda de estudiante](evidencias/h01/interfaz/estudiante.png). Solo la cuenta habilitada abrió el editor desde Mis eventos. Una búsqueda sin coincidencias ofreció quitar los filtros.

### Cuentas de demostración

- **P11 · Identidad.** En la base de revisión se actualizaron los dos organizadores existentes. Se verificaron el nombre visible y el correo en el perfil y en Supabase Auth. Se conservaron identificadores, contraseñas, permisos y sesiones. No había actividades asociadas. La cuenta de Emilia Rojas no cambió.
- **P11 y P15 · Ingreso y permisos.** En una instancia aislada se probaron el alta con el [script de demostración](../scripts/demo.mjs) y el cambio de los perfiles anteriores. Las mismas contraseñas sintéticas permitieron entrar con las [direcciones actuales](../README.md#user-content-12-instalación-y-configuración). En Android, [Lukas Covarrubias](evidencias/h01/interfaz/explorar-lukas.png) y [Sebastian Morales](evidencias/h01/interfaz/mis-eventos-sebastian.png) accedieron a **Mis eventos** y **Crear actividad**. La estudiante no recibió esas acciones. Se cerraron las tres sesiones. Las capturas anteriores conservan los nombres de sus respectivas pruebas.

### Editor de actividades

Android 16 (API 36.1), APK de depuración y Supabase local aislado. Datos sintéticos. Estas capturas corresponden a la revisión del editor, no al recorrido inicial de la tabla inferior.

- **P01 · Crear y editar.** En [Crear actividad](evidencias/h01/interfaz/editor.png) se guardó «Taller de podcast» solo con el título. Se comprobó en la base un borrador en versión 1, sin fechas ni aforo. Al editarlo se completaron el tipo, la descripción y la [ubicación, programación y capacidad](evidencias/h01/interfaz/programacion.png).
- **P01 · Horario y cupos.** Se pasó de diciembre a enero con el [calendario](evidencias/h01/interfaz/selector-fecha.png). El [reloj](evidencias/h01/interfaz/selector-hora.png) fijó el inicio el 14/01/2027 a las 18:30 de Santiago y sugirió las 19:30 para el término. Se eligieron las 20:00, se sumó y restó un minuto y se ajustaron los cupos de 29 a 31 y luego a 30.
- **P01 y P10 · Confirmación.** Abrir la [revisión](evidencias/h01/interfaz/revision-editor.png), volver con Atrás y revisarla otra vez no cambió la versión 1. Solo al confirmar quedó [publicada con 30 cupos](evidencias/h01/interfaz/publicacion-editor.png), versión 2. Al editarla se ofreció **Revisar cambios**, sin opción de volver a borrador. Guardar 31 cupos conservó la publicación y dejó la versión 3.
- **P07 · Salida y teclado.** Sin cambios, la flecha volvió sin advertencia. Con cambios, [Seguir editando](evidencias/h01/interfaz/descartar.png) conservó el título. Descartar desde Atrás no creó una fila. Se comprobaron las [acciones con Gboard](evidencias/h01/interfaz/borrador-teclado.png), el [editor al 135 %](evidencias/h01/interfaz/editor-grande.png), los selectores y el aforo con teclado numérico. No se certifica TalkBack, teclado físico ni iOS.
- **Pruebas focales.** `npm run typecheck` y `npm run lint` sin errores. `npm test -- tests/model.test.ts tests/screens.test.tsx`: 33 aprobadas. Incluyen días imposibles, horas ambiguas o inexistentes en Santiago, límite de 30 minutos, cambio de año, límites de aforo, conflicto de versión y reintento sin duplicar el alta.

## Resultados de H01 · 22 de diciembre de 2026

Versión local 0.1.0. Las pruebas de esta tabla y sus capturas corresponden al diseño inicial, anterior a Git. La aplicación y sus pruebas quedaron registradas en `70f2908f2b` y `ff2694c882`, respectivamente. [Arranque y comandos](../README.md) · [Pruebas automatizadas y compilación](evidencias/h01/verificacion.txt) · [Respuestas REST](evidencias/h01/rest.txt). Las capturas proceden del emulador Android 16, API 36.1, x86_64, 900 × 2000 px, 400 dpi. Cuentas y talleres sintéticos. Se distinguieron los dobles de [Jest](../tests/screens.test.tsx) de la [base real local](../supabase/tests/database/acceso_y_eventos.test.sql) y las [peticiones HTTP](../scripts/rest.mjs).

| Caso y alcance | Resultado observado |
|---|---|
| P01 · Aprobado en H01 | En la APK, [formulario](evidencias/h01/formulario.png) de «Git en equipo»: el [31 de febrero](evidencias/h01/fecha-invalida.png) no produjo un alta. Tras corregir al 15/03/2027, [revisar](evidencias/h01/revision.png) todavía no escribió datos. Al confirmar apareció [una publicación](evidencias/h01/publicado.png) con 20 cupos. Cancelar sin motivo no cambió la fila. [Cancelar con motivo](evidencias/h01/cancelado.png) preservó la versión 4 en el historial y retiró el taller del catálogo. REST cubrió también una charla. |
| P03 · Aprobado | En la APK se creó [Encuentro de aula](evidencias/h01/borrador.png), se cambió B-204 por [B-305](evidencias/h01/borrador-editado.png) y se confirmó la [eliminación](evidencias/h01/eliminado.png). Se comprobó la ausencia en PostgreSQL. La prueba REST independiente registró POST 201, GET 200, PATCH 200, DELETE 200 y GET 200 con `[]`. |
| P07 · Parcial | Se revisaron [acceso](evidencias/h01/acceso.png), [agenda](evidencias/h01/agenda.png), [filtros sin resultados](evidencias/h01/filtros.png), formulario, ficha, foco y mensajes. Véanse los límites de accesibilidad debajo. |
| P10 · Aprobado en línea | Otra sesión del titular cambió B-204 a B-305, versión 3. Al guardar B-303 desde la versión 2 se conservó la [edición en conflicto](evidencias/h01/conflicto.png). Solo al descartar se mostró la [versión vigente](evidencias/h01/version-vigente.png). En Expo Go el catálogo pasó de B-204 a B-305 al pulsar **Actualizar**. |
| P11 · Aprobado para acceso y roles | [Alta como estudiante](evidencias/h01/alta.png), habilitación externa, [gestión propia](evidencias/h01/mis-eventos.png), revocación y actualización sin salir. Se cerró sesión, se ingresó con otra cuenta y se recuperó el acceso con un correo recibido en Mailpit. La nueva contraseña permitió entrar. Los ajustes de preferencias y la función premium de usuario no forman parte de H01. |
| P15 · Aprobado para eventos y perfiles | Una estudiante vio la [ficha sin gestión](evidencias/h01/ficha-estudiante.png). Su PATCH directo devolvió HTTP 200 con `[]` y no cambió B-204. También se rechazaron cambios del organizador ajeno y anónimo, incluso sin filtros. La cuenta premium sin habilitación no publicó. Al [revocar durante el guardado](evidencias/h01/permiso-retirado.png) no hubo alta, se conservó el título y al rehabilitar se guardó un solo borrador. No se probaron inscripciones. |
| P17 · Diagnóstico Android | Se reprodujo una [espera al acceder](evidencias/h01/espera.png) en Expo Go y se comprobó su corrección en Expo Go y la APK. La [bitácora](04-BITACORA.md) recoge además la compilación y la conexión a Metro. |

### Alcance de accesibilidad

- Con el texto al 135 %, la [tarjeta](evidencias/h01/teclado.png) situó la fecha encima de los datos. Tab recorrió Cerrar sesión, Buscar y filtrar, Actualizar y la tarjeta. Enter abrió la [ficha ampliada](evidencias/h01/ficha-ampliada.png) y permitió volver. Al variar la escala con la app abierta, Android recreó la actividad y volvió al catálogo. Después de buscar, el teclado virtual Gboard pudo reaparecer con Tab. No se certifica el recorrido completo con teclado físico.
- TalkBack 16.0.0.777931756: se observó [foco de accesibilidad en la ficha](evidencias/h01/talkback.png). No se verificó la locución ni una tarea completa sin vista. Se restauraron la escala y los servicios de accesibilidad del emulador.
- Contraste calculado por luminancia relativa sRGB a partir de los [colores de la interfaz](../src/components/ui.tsx): texto principal sobre fondo 13,62:1, texto secundario 6,46:1, texto blanco sobre botón azul 7,51:1, error sobre fondo 6,49:1 y borde del campo sobre fondo 3,39:1. Es una muestra de estados, no una certificación WCAG.

Los casos no enumerados siguen pendientes. El reintento de publicación tras un fallo de red se cubrió con dobles en Jest. En el emulador, quitar el túnel de ADB no impidió la publicación; esa maniobra no acredita desconexión. P09 y P13 siguen sin ejecutar. No hay validación en iOS ni dispositivo físico.

## Demostración propuesta

Un organizador habilitado crea el taller «Introducción a Git» en la sala B‑204 y lo publica. Una estudiante lo encuentra, se inscribe y lo ve en su agenda. Un retiro permite comprobar el aviso de oferta en la app y el buzón de prueba. El organizador cambia la sala a B‑305 y la estudiante comprueba el cambio al actualizar la app. El titular registra asistencia mediante QR y manualmente. Para demostrar cancelación y eliminación se utilizan otras dos actividades, una publicada y un borrador. Ver el [ejemplo con reloj y cupos](07-FLUJO-EVENTOS.md).

Esta historia permite mostrar el valor de la app en pocos minutos. El escenario de pérdida de red se ejecuta aparte para poder observar qué datos permanecen locales y cuándo se publican. Los nombres de salas y de personas son datos sintéticos.

## Orden de comprobación propuesto

1. **Contrato REST.** Preparar dos cuentas organizadoras, una estudiante y una sesión anónima de prueba. Verificar acceso, CRUD, reglas por fila y que ninguna cuenta se pueda habilitar a sí misma.
2. **Recorrido mínimo.** Iniciar sesión, crear un taller, publicarlo, inscribirse con otra cuenta, cambiar la sala y comprobar el resultado al actualizar.
3. **Resistencia a fallos.** Cortar la red, cerrar la app, reconectar y gestionar cambios concurrentes. Reintentar sin duplicar eventos ni inscripciones.
4. **Experiencia completa.** Cubrir periféricos, información externa, difusión, preferencias, acceso premium y accesibilidad. Medir las consultas. Validar por separado recordatorios locales y calendario de alcance acotado.
5. **Cierre.** Repetir la demostración desde una instalación limpia. Verificar los enlaces de la entrega, el informe y la trazabilidad de R1 a R9.

## Casos reproducibles

| Caso | Ejecución | Resultado esperado y evidencia |
|---|---|---|
| P01 · Gestión | Con cuenta de organizador habilitado, crear una charla con fecha inválida, corregirla, guardarla, modificar la sala y cancelarla. | Mensaje comprensible, una sola alta, cambios visibles, cancelación inequívoca y regreso a la agenda. Capturas y prueba del formulario. |
| P02 · Asistencia | Una cuenta de estudiante se inscribe dos veces, retira su inscripción y consulta una actividad cancelada. | Como máximo una inscripción activa por cuenta y evento. Rechazo coherente después de la cancelación. Conservar llamadas y conteos saneados. |
| P03 · CRUD REST | Con una sesión organizadora, crear un borrador, obtenerlo, editar un campo y eliminarlo. Buscar otra vez el identificador. | Registrar POST, GET, PATCH y DELETE con filtros exactos. Comprobar los datos en cada respuesta y la ausencia final con una cuenta habilitada. Conservar evidencia sin tokens. |
| P04 · Recordatorio local | Programar un aviso en el teléfono. Cambiar hora o zona y cancelar el evento. Repetir con permiso rechazado. | Tras actualizar el evento, queda un único recordatorio vigente o ninguno según corresponda. Usar reloj de prueba y validar en el dispositivo. |
| P05 · Añadir al calendario | Elegir un calendario autorizado, añadir el taller, cambiar la sala y actualizar la misma entrada desde la app. Repetir sin permiso. | Confirmar una sola entrada, fecha y lugar correctos. Registrar dispositivo y calendario probados. Si el permiso falla, conservar la inscripción. |
| P06 · Importar del calendario | Seleccionar una entrada, importarla dos veces y repetir con un evento de día completo. | Una sola copia personal sin publicación institucional ni cambio de fecha. Automatizar la correspondencia de datos y comprobar un caso real. |
| P07 · Accesibilidad | Revisar roles, etiquetas, estados, foco, contraste, texto ampliado y permisos denegados; complementar con recorridos TalkBack y VoiceOver por plataforma. | Separar revisión estática, Jest y ejecución nativa; documentar hallazgos y correcciones. No aprobar lectores de pantalla sin locución/operación real en el dispositivo. |
| P08 · Usabilidad | Pedir a participantes que encuentren un taller, se inscriban e identifiquen un cambio de sala sin instrucciones de navegación. | Anotar tiempo, éxito, errores y ayudas. Priorizar una mejora a partir de lo observado y repetir la tarea. Separar sesiones reales de pruebas internas. |
| P09 · Sin conexión | Con sesión de organizador habilitado, desconectar, crear o editar una actividad propia, cerrar, abrir y reconectar dos veces. | Persistencia tras reinicio, estado pendiente explícito y un solo cambio remoto confirmado. Conservar captura de ambos estados y conteo remoto. |
| P10 · Actualización y conflictos | Abrir una actividad, cambiarla con otra sesión autorizada y actualizar la agenda manualmente. Intentar guardar después una edición desactualizada. | La consulta devuelve la última versión. La edición antigua exige resolver el conflicto. No se espera propagación instantánea. |
| P11 · Acceso y perfil | Registrar una cuenta y verificar su perfil inicial de estudiante. Habilitarla en Supabase, actualizar su sesión, publicar un evento propio, revocar el permiso y repetir. Probar preferencias, acceso sin sesión, cambio de usuario y premium por separado. | Solo la cuenta habilitada puede publicar. Al revocar, la siguiente operación remota deberá rechazarse. El cambio de cuenta aísla los datos privados. |
| P12 · API externa | Consultar ubicación y sugerencias. Repetir con respuesta vacía, inválida, lenta, límite de peticiones y error transitorio. | Validación del contrato, estados comprensibles, reintentos limitados y acceso a información ya guardada cuando corresponda. Adjuntar una respuesta real anonimizada. |
| P13 · Rendimiento | Medir el mismo recorrido antes y después de una mejora. Comparar primera carga y repetición por separado. | Datos brutos, mediana, peticiones y explicación de resultados. Si no mejora, registrarlo y revisar la hipótesis. |
| P14 · Compartir | Jest: verificar whitelist, vista previa, cancelar antes de abrir el selector, cancelar `Share.share` y manejar error sin mutar el evento. En dispositivo, abrir la hoja nativa y comprobar el retorno con un evento sintético. | El mensaje incluye solo título, descripción pública, fecha/hora y ubicación; excluye IDs privados, credenciales, datos personales, inscripción y QR. Los mocks no acreditan selector ni entrega. Registrar runtime nativo como pendiente hasta probarlo. |
| P15 · Seguridad | Ejecutar pruebas de políticas de PostgreSQL y peticiones REST directas en un entorno de prueba. Intentar publicar como estudiante, con y sin premium, cambiar el rol propio, editar un evento ajeno o inscribir a otra persona. Reutilizar resultados válidos de hitos previos si el código no cambió. | Verificar datos protegidos intactos y repetir cada operación con un usuario legítimo. Comprobar filas afectadas además del estado HTTP. Si pgTAP/REST no corren, mantener P11 parcial y no atribuir PASS al servicio. |
| P16 · Periféricos | Probar la ubicación por GPS y la cámara para leer el QR personal de un inscrito. Probar permiso concedido, rechazo, revocación, espera agotada y lectura repetida. | Medir respuesta, evitar lecturas dobles y confirmar que se puede completar el flujo sin permiso mediante entrada manual. |
| P17 · Depuración | Registrar versión de emulador o dispositivo, compilación, pasos de reproducción, error, causa y corrección. Repetir el escenario en las plataformas de entrega. | Informe de regresión con resultado por plataforma. Un binario compilado no demuestra una prueba funcional superada. |
| P18 · Último cupo | Solicitar simultáneamente el único cupo desde dos sesiones distintas que admiten espera. Reintentar la ganadora. | Una confirmación, una persona en espera y ningún duplicado. Confirmadas más reservas vigentes no exceden el aforo. |
| P19 · Oferta por orden | Liberar un cupo con dos personas esperando. Intentar tomarlo desde una tercera cuenta. Aceptar dos veces como primer turno. | La oferta reserva el cupo. Solo su titular puede aceptarla. Queda una inscripción confirmada y un QR vigente. |
| P20 · Vencimiento | Con reloj de prueba, emitir a las 16:10 para un taller de las 18:00. Probar aceptación a las 17:09:59 y en un caso independiente a las 17:10. Repetir con rechazo. | El primer intento en plazo se admite. Al vencer o rechazar se ofrece al siguiente. El nuevo vencimiento no pasa de las 17:30. |
| P21 · Frontera | Antes y exactamente a las 17:30 intentar inscripción, retiro, aceptación y control en un taller de las 18:00. Intentar control exactamente a las 19:30, hora de fin. | A las 17:30 solo se habilita el control. A las 19:30 se cierra también el control. Una oferta no confirmada queda sin cupo. |
| P22 · QR y lista | Escanear dos veces un QR correcto, repetir por lista y probar otra persona sin cámara. | Una marca por persona, conservando autor, hora y método iniciales. No contar dos veces. |
| P23 · Control inválido | Intentar marcar con otro organizador, QR de evento ajeno, inscripción retirada, oferta sin aceptar o actividad cancelada. | Ninguna marca nueva. La vía manual exige los mismos permisos y horario. |
| P24 · Aviso y correo | Verificar el aviso al actualizar la agenda y el mensaje en buzón local. Simular fallo, reintento, duplicación y demora después del vencimiento. | Una oferta y un mensaje lógico por destinatario. El fallo de correo no altera el plazo. Descartar envíos pendientes obsoletos y proteger datos personales. |
| P25 · Cambios | Inscribir a un organizador en evento ajeno y luego en el propio. Reducir aforo por debajo de la ocupación, ampliarlo y cancelar con fila activa. | Solo se admite la inscripción ajena. Se rechaza la reducción inválida. Una ampliación atiende la fila. Una cancelación invalida ofertas y QR sin ofrecer nuevos cupos. |

## Casos de autorización que deben comprobarse por separado

- El registro normal crea un estudiante incluso si se intenta enviar un rol como dato de perfil. El cliente móvil carece de panel de administración y de permisos para modificar habilitaciones.
- Un organizador habilitado publica un taller y una estudiante lo consulta y se inscribe.
- Una estudiante intenta publicar y cambiar la sala de un taller desde un cliente de pruebas sin pasar por la UI. El servicio rechaza la operación incluso si la cuenta es premium.
- Un segundo organizador intenta modificar o cancelar un taller ajeno. Verificar la política de propiedad acordada.
- Una estudiante importa una actividad personal. Verificar que no aparezca en el catálogo común ni modifique el original de otro organizador.
- Un organizador guarda un borrador sin red. Se le retira la autorización y se reconecta tras actualizar su sesión. La publicación debe rechazarse y se conserva el borrador con una explicación.

## Cómo medir sin sesgar el resultado

**Ejemplo para R9.** Cargar la agenda con un conjunto fijo de eventos de prueba. Comparar una consulta inicial que descarga todos los campos permitidos con una proyección de los campos necesarios en la lista. Mantener los mismos identificadores, orden, límite, caché, condiciones de red y dispositivo. Medir por separado el primer acceso y la reapertura. Ejecutar cinco repeticiones por condición como protocolo interno y conservar las mediciones. Comprobar que la ficha completa sigue disponible y que actualizar muestra un cambio de sala.

| Versión | Condición | Repeticiones | Mediana hasta contenido útil | Peticiones y bytes | Datos correctos |
|---|---|---:|---|---|---|
| Base | Primera carga y reapertura, por separado | 0 | Sin medir | Sin medir | Pendiente |
| Optimizada | Mismas condiciones | 0 | Sin medir | Sin medir | Pendiente |

## Registro de resultados

Cada ejecución debe identificar caso, fecha, commit, plataforma, versión, entorno, datos sintéticos, pasos, resultado esperado, observación real y enlace a la evidencia. Usar los estados pendiente, aprobado, fallido o bloqueado. Para un bloqueo, indicar causa e impacto. Separar pruebas unitarias con dobles, Supabase local y servicios externos reales.

Ejecutar en cada cambio las pruebas rápidas de tipos, estilo, lógica y reglas pertinentes. Ampliar las pruebas de dispositivo cuando un recorrido corto sea reproducible. Conservar resultados por separado para que una falla en un entorno no oculte los casos correctos. Ocultar credenciales, tokens y datos personales antes de publicar capturas o registros.
