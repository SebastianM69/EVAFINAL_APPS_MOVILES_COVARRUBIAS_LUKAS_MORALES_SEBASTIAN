# 04 · Bitácora de decisiones

**24 de diciembre de 2026 · H03 cerrado con límites en `main`; revisión del equipo aprobada y aceptación principal 100%**

## Acuerdos vigentes

- **Producto.** Actividades universitarias, talleres y charlas. Los organizadores habilitados publican. Los estudiantes se inscriben.
- **Base.** Proyecto independiente, con TypeScript, React Native, Expo y el stack útil de EVA3. Reutilizar módulos solo cuando faciliten el trabajo y superen pruebas en el nuevo contexto.
- **Evaluación.** Apuntar a los 100 puntos de la rúbrica adjunta, aplicando las aclaraciones posteriores del docente. Mantener un informe formal de seis páginas además del repositorio.
- **Actualización docente.** Notificaciones en tiempo real y sincronización de datos en tiempo real quedan fuera de evaluación. El calendario recibe poco peso. El profesor aconseja una API REST autenticada con CRUD de eventos.
- **Backend.** Supabase con Auth, PostgreSQL y API REST. Se conserva el stack móvil de EVA3 y se reemplazan los servicios Firebase de esa evaluación.
- **Proceso.** Los resultados de cada hito se acreditan con pruebas de este proyecto. El equipo autorizó avanzar a H02 después de publicar H01. Revisar cada hito antes de iniciar el siguiente.
- **D04 · Autorización docente.** El equipo confirmó que el profesor admite el stack propuesto para este examen. La justificación y los ejemplos se incorporaron al README.
- **D09 · Habilitación de la cuenta.** Registro inicial como estudiante y habilitación de organizadores directamente en Supabase. La app móvil no incluye panel administrativo.
- **D10 y D11 · Cupos y perfiles.** Aforo limitado y lista de espera. Un organizador puede inscribirse con su cuenta en actividades de otros organizadores.
- **D12 · Oferta.** El primer turno dispone de una hora como máximo para aceptar. La app y el correo electrónico comunican la oferta. Al rechazar o vencer, se atiende el siguiente turno si sigue abierto el plazo.
- **D13 y D14 · Horarios.** Inscripciones y retiros cierran 30 minutos antes del inicio. Desde ese momento hasta el término se registra asistencia por QR o lista manual.

## Checkpoint H03

**24-12-2026 · Agenda universitaria 0.1.0 · H03 cerrado con límites; implementación publicada en `main` (`879a42e`).** H03 fue autorizado, implementado y probado; la revisión del equipo fue aprobada el 24-12-2026. La [evidencia y sus límites](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos) están registrados.

- **F01, F10, F14 y F16 · R4–R6 y R8.** [Migración de asistencia](../supabase/migrations/20261223120000_asistencia.sql), [cliente REST](../src/data/attendance.ts), [control de asistencia](../src/components/AttendanceControl.tsx) y [sugerencia GPS](../src/components/CampusLocation.tsx). El QR es opaco; la lista y las marcas se validan en el servidor. GPS solo sugiere ciudad, distrito o región; el lugar permanece manual y editable.
- **Pruebas.** [pgTAP 81/81](evidencias/h03/pgtap.txt), [REST](evidencias/h03/rest.txt), `npm run typecheck`, `npm run lint` y 39/39 pruebas iniciales del modelo y pantallas. Tras los fixes: [regresión focal](../tests/campus-location.test.tsx) y [permiso de cámara](../tests/attendance-control.test.tsx), junto con `tests/screens.test.tsx`: 26/26; typecheck y lint aprobados.
- **P16 · validación física/AVD, cerrado con límites.** En el AVD, tras los fixes, el geocoder agotó 30 segundos, liberó el bloqueo y permitió iniciar un segundo intento; no produjo una sugerencia exitosa. Revocar Cámara desde Ajustes impidió abrir el lector y mostró la alternativa de Ajustes/manual; restaurarla abrió la vista previa. El usuario principal confirmó en Android e iOS GPS y lectura óptica QR, además de GPS iOS limitado a ciudad/distrito/región y revocación/restauración final de Cámara. No se escaneó QR en la última comprobación de permisos; el backend conserva una sola fila sin identificar plataforma. No se retuvieron direcciones ni capturas; ver [registro P16](evidencias/h03/p16-fisico-20261224.txt).
- **Revisión y aceptación · 24-12-2026.** Revisión del equipo aprobada; el usuario principal aprueba el funcionamiento al 100%. P16 conserva los límites de atribución de plataforma y evidencia. Al cierre H03, H04 aún no estaba autorizado; la autorización posterior está en el checkpoint H04.
- **Cierre H03.** Cerrado en el alcance aprobado con los límites anteriores. H04 se inició después con autorización explícita; H05/H06 siguen fuera de alcance.

## Checkpoint H04

**24-12-2026 · H04 autorizado (estado previo a F07).** El código funcional y CI estaba publicado en `h04/ci-maestro` hasta `e15e87c615`; a esa fecha `main` conservaba el historial H01–H03 y el dispatcher manual `44a0c4b3a3`. H04 todavía no se había fusionado. El workspace se trasladó desde C a D y después se renombró; `.git`, `.env.local`, dependencias y cambios locales se conservaron. H05/H06 no iniciados.

- **C02 · cerrado 7/7.** G04 aisló el borrador sintético por cuenta; cuenta A preservada y B retirada. Véase [evidencia APK/G04](evidencias/h04/g03-g04-apk-autonoma.txt).
- **C03 · cerrado 7/7.** SQLCipher raw pasó en Android: cabecera no SQLite, sin texto plano sintético en DB/WAL/SHM y consulta convencional sin clave rechazada. Véase [evidencia C03](evidencias/h04/c03-sqlcipher.txt). La APK Release aprobada fue reinstalada tras el diagnóstico.
- **Alcance de asistencia/QR.** Los cambios en `src/app/asistencia/[id].tsx` y `src/app/qr/[id].tsx` pasan el `userId` autenticado a `getEvent` para respetar el aislamiento por cuenta de la caché H04. No cambian el flujo de cámara, QR ni los permisos H03. `tests/attendance-control.test.tsx` agrega solo el mock de `authStorage` para aislar la persistencia H04 en esa prueba.
- **F01–F07 cerrados en Android.** Correcciones de conflictos, rebase de propietario, estado HTTP y snapshots fuera de orden; F04 fija Maestro 2.13.0 por SHA-256 oficial. F05 documentó matriz, evidencia, alcance asistencia/QR y backup. F06 pasó 47/47 pruebas focales, typecheck y lint. F07 se integró mediante PR #1, commit `17d7f86`; [evidencia de correcciones](evidencias/h04/review-p1-followups.txt). iOS nativo H04 continúa pendiente; R3/R6/R9 siguen como brechas académicas documentadas.

- **Persistencia y cuenta.** `app.json` activa `useSQLCipher`; `offline-store.ts` verifica `PRAGMA cipher_version` antes de crear tablas y falla cerrada si el binario no trae SQLCipher. SecureStore guarda la clave. La sesión Auth, el perfil, las actividades cacheadas y el outbox solo se escriben en esa base. Las filas locales se consultan por UID; cada REST request H04 queda fijada al bearer de esa cuenta.
- **Operaciones.** Guardar una actividad y su operación pendiente ocurre en la misma transacción. Los reintentos conservan el ID de operación; altas usan UUID estable y las ediciones comparan la versión del servidor. La interfaz distingue pendiente, conflicto y versión confirmada. La resolución requiere una decisión explícita: conservar y rebasar o descartar y recargar.
- **Baseline C04 anterior a F01–F04.** Desde D, `npm run typecheck` y `npm run lint` aprobaron. `npm test -- --runInBand tests/offline-sync.test.ts tests/screens.test.tsx tests/attendance-control.test.tsx`: 3 suites, 32/32 pruebas en esa ejecución. La APK Android SQLCipher se instaló. P09 real: edición pendiente sobrevivió force-stop/reapertura offline y llegó una vez al servidor (v1→v2); segundo reintento dejó una fila/v2. P10 real: segunda sesión Auth de la misma cuenta produjo v3; el cliente preservó el borrador y exigió rebase explícito, confirmado como v4. [Evidencia y capturas](evidencias/h04/p09-p10.txt). Stack H04 separado; H01/H03 intactos.
- **iOS pendiente, build/runtime.** Bundle JS y prebuild/autolinking pasaron: `expo.sqlite.useSQLCipher=true`, `ExpoSQLite` y `ExpoSecureStore`. No hubo `pod install`, compilación ni runtime de SQLCipher, Keychain/Auth o P09/P10 en iOS; [evidencia estática](evidencias/h04/ios-export.txt). Los despachos G01 tampoco ejecutaron un build iOS. `expo install --check` sigue señalando cuatro versiones patch previas de Expo, Linking, Router y Jest Expo; no se actualizaron por ser ajenas al alcance.
- **G01 · disponibilidad y compatibilidad de CI.** El dispatcher manual de `main` usa un único runner estándar público `xcode-27`, sin matriz y con `cancel-in-progress: false`. Cuatro despachos: el primero se detuvo por verificar Supabase antes de `npm ci`; el segundo terminó con código 127 en la instalación/verificación de Maestro, sin error interno disponible; el tercero y el cuarto fueron cancelados por GitHub tras 15:02, con `runner_id=0`, nombre de runner vacío y cero pasos. No hubo stack, simulador ni build. La alternativa `macos-26-intel` se descartó documentalmente: Xcode 26.6 trae SDK/simulador iOS 26.5, mientras Expo SDK 58 está construido para iOS 27; además, el runtime nativo de Supabase no admite macOS Intel. [Evidencia, ejecuciones y fuentes](evidencias/h04/ci-runners.txt). G01 CI iOS sigue bloqueado; G02–G04 Android local se ejecutaron después y G03/G04 pasaron.
- **Protecciones.** H01/H03 y sus volúmenes permanecen intactos; no se ejecutó `db reset` ni se registraron cuentas reales. H04 se integró en `main` por PR #1; `h04/ci-maestro` permanece respaldada localmente y en origin. No se repitieron pruebas ni builds para este cierre. H05/H06 no iniciados; iOS nativo H04 pendiente.

### F07 · Integración controlada · COMPLETADA

- PR #1 se fusionó manualmente en GitHub con el commit de integración `17d7f861f862c8d7b44e130af07ce6b3023edd52`. H04 Android quedó cerrado e integrado en `main`.
- La rama local `main` se actualizó con `git fetch origin` y `git pull --ff-only origin main`; `main` y `origin/main` coinciden en `17d7f861f862c8d7b44e130af07ce6b3023edd52`, con árbol de trabajo limpio.
- `h04/ci-maestro` permanece respaldada localmente y en origin en `69e28ff2bbb39a24b5fbe4e65a692f66a5e23a29`. La validación nativa iOS H04 sigue pendiente. No se inició H05/H06 ni se repitieron pruebas o builds.

## Checkpoint H02

**23-12-2026 · Agenda universitaria 0.1.0 · Cambios locales sobre `9f8ec64` de `main`.** H02 autorizado e implementado. Consultar [pruebas, capturas y límites](03-PLAN-PRUEBAS.md#h02-reservas-y-espera). P07 parcial. No se ha iniciado H03.

- **F01, F10, F13 y F16 · R5, R6 y R8.** [Reservas en PostgreSQL](../supabase/migrations/20261223000000_reservas.sql), [cliente de participación](../src/data/reservations.ts) y [correo local](../scripts/correo.mjs). Confirmación única, espera voluntaria, ofertas en orden, aceptación explícita y cierre 30 minutos antes de comenzar. El temporizador de la app no decide la validez.
- **F01, F07 y F15 · R4–R6.** [Explorar](../src/app/index.tsx), [ficha](../src/app/eventos/%5Bid%5D.tsx), [acciones](../src/components/Participation.tsx) y [Mi agenda](../src/components/MyAgenda.tsx). Se probó la oferta al abrir y volver al primer plano, el cambio de sala, la caducidad visible y la cancelación con motivo.
- **Pruebas.** [pgTAP](../supabase/tests/database/reservas.test.sql), [dos sesiones por el último cupo](../scripts/reservas.mjs) y [pantallas](../tests/screens.test.tsx). 39/39 en Jest, 191/191 en PostgreSQL, REST de ambos hitos aprobado. [Correo entregado](evidencias/h02/correo.png) y [promoción automática sin sesiones](evidencias/h02/cron.txt). Sin validar iOS, teléfono físico, correo externo ni asistencia.

### Cómo retomar

1. Abrir la raíz que contiene `AGENTS.md`, `package.json`, `src/`, `supabase/` y `docs/`. El [encargo inicial](../00-PLAN-DE-IMPLEMENTACION-INICIAL.md) sirve para contrastar H01, no para volver a generarlo.
2. Antes del [arranque local](../README.md#user-content-13-ejecución-del-proyecto), comprobar si ya están abiertos Metro, el emulador o Supabase. Nunca montar dos instancias sobre el mismo volumen. Conservar `.env.local` y las cuentas. La base de revisión de H01 no se migró en el ensayo: H02 se probó con almacenamiento temporal.
3. Para demostrar H02, aplicar la migración pendiente a la instancia local elegida, iniciar `npm run correo` y seguir [la prueba con tres cuentas](03-PLAN-PRUEBAS.md#user-content-h02-reservas-y-espera). No trasladar los talleres temporales ni reutilizar sesiones de pruebas.
4. La reanudación vigente parte del [checkpoint H05.04](#user-content-checkpoint-h0504-f11p12p13), conservando H05.01/P11 parcial y H05.02/P04, H05.03/P05-P06 como antecedentes. No usar la base de revisión. H05.05/H06 requieren autorización.

**H01 · Cuentas de demostración actualizadas.** [Lukas Covarrubias](evidencias/h01/interfaz/explorar-lukas.png) conserva `organizador@agendauniversitaria.com`. [Sebastian Morales](evidencias/h01/interfaz/mis-eventos-sebastian.png) usa `organizador2@agendauniversitaria.com`. La cuenta de estudiante no cambió. Para la demostración, usar las [direcciones actuales](../README.md#user-content-12-instalación-y-configuración) con las contraseñas existentes.

**Mensaje histórico de reanudación H03 (superado por el checkpoint H04):**

> Retoma Agenda universitaria desde el checkpoint H03 de `docs/04-BITACORA.md`. Lee `AGENTS.md`, el README, las pruebas y el informe de revisión H03. El commit `879a42e` está publicado en `main`; espera la revisión del equipo. No inicies H04 sin mi autorización.

### Estado de los hitos

| Hito | Estado | Próxima comprobación |
|---|---|---|
| H01 · Acceso y CRUD | Publicado en `main` hasta `9f8ec64` | Conservar la regresión de acceso y gestión |
| H02 · Inscripción y espera | Publicado en `main` hasta `1c54b62`; comprobado en Supabase local y Android | Revisión del equipo |
| H03 · Asistencia | Cerrado en `main` (`879a42e`); usuario principal aprueba funcionamiento al 100%; QR/GPS Android/iOS y cámara final iOS confirmados | Cerrado con límites documentados |
| H04 · Recuperación | Cerrado e integrado en `main` por PR #1 (`17d7f86`); `h04/ci-maestro` respaldada en local/origin | Android cerrado; validación nativa iOS pendiente |
| H05 · Complementos | H05.01/P11 parcial; H05.02/P04, H05.03/P05-P06 y H05.04/F11 implementados | H05.04: Jest 4 suites/45 PASS, TypeScript/ESLint PASS; P13 cliente real 5→1 requests/2120→424 B, equivalente. Runtime móvil y P13 end-to-end pendientes; pgTAP/REST H05.01 sin resultado; H05.05 no iniciado |
| H06 · Evaluación | Planificado | Revisar los nueve indicadores y el informe de seis páginas |

## Checkpoint H05.01 P11 parcial

**25-12-2026.** Rama `h05/complementarias`, creada desde `main`/`origin/main` `fa8eb375996346c12f16a804135d2a4d9e3af8f7`.

- Preferencias de perfil y pantalla protegida de Perfil implementadas; el resumen premium valida permisos en backend y agrupa asistencias por período/categoría.
- Evidencia previa válida: TypeScript PASS, ESLint PASS y Jest focal PASS (2 suites, 31/31 pruebas). El código no se modificó durante esta reanudación.
- Tras el traslado a D:, el primer arranque aislado detectó una plantilla ausente en el workspace temporal; se copió `recuperar.html` allí. El segundo falló al iniciar la base con `exec /usr/local/bin/docker-entrypoint.sh: exec format error`; la CLI informó limpieza incompleta. Inventario de solo lectura: sin contenedores, redes ni volúmenes H05. No se ejecutó `stack destroy`.
- pgTAP y REST no se ejecutaron. No hubo runtime Android ni compilación nativa. H01–H04 no se usaron ni modificaron. Ver [evidencia](evidencias/h05/p11-preferencias-premium.txt).
- P11 permanece parcial; no se hizo commit ni push porque faltan las pruebas de servicio. H05.02 no iniciado.

## Checkpoint H05.02 F03/P04

**25-12-2026.** Rama `h05/complementarias`; checkpoint H05.01 `01bed7955e643a57188ad1b735e7773d0c9f94e0` publicado en origin con P11 parcial.

- Preferencias de recordatorio y anticipación reutilizan el perfil H05.01. Solo se programan actividades publicadas con inscripción confirmada; el aviso se calcula respecto del inicio.
- Permiso solicitado al activar; denegación deja la preferencia inactiva. La reconciliación actualiza/cancela cambios, evita duplicados, filtra por UID y elimina los avisos propios al cerrar sesión.
- 42/42 pruebas focales, TypeScript y ESLint PASS. Son pruebas automatizadas con Expo Notifications simulado; no hubo build ni runtime nativo.
- `expo-notifications` `~58.1.12` agregado; `app.json` deshabilita notificaciones remotas. No se implementó push.
- P11 pgTAP/REST sigue pendiente por el bloqueo Docker documentado en el checkpoint H05.01. H05.03 no iniciado; sin merge.

## Checkpoint H05.03 · F04/F05/F06 · P05/P06

**25-12-2026.** Rama `h05/complementarias`, base `acc36ada330e6adf4f9fc62c1f8081b6a90c4ff5`.

- `expo-calendar ~58.0.8` compatible con Expo SDK 58; `app.json` incorpora el config plugin y propósito del permiso. Solo se añadieron eventos por acción explícita; la importación lee el calendario/mes elegido y conserva únicamente la entrada seleccionada en SecureStore por UID.
- F04 usa el ID nativo guardado por cuenta para actualizar la misma entrada; F05 deduplica por calendario/evento; F06 preserva `allDay` y zonas horarias. Denegar permisos no toca inscripciones.
- Pruebas focales: 3 suites, 38/38 PASS; TypeScript, ESLint y JSON `app.json` PASS. Todos los tests Calendar usan dobles.
- Sin compilación ni runtime Android/iOS; no hay prueba real de selección, permisos, actualización o entrada todo-el-día en el dispositivo. Docker no se reparó; P11 pgTAP/REST de H05.01 siguen sin ejecutarse.
- No se tocó esquema, outbox ni sincronización H04. No merge. H05.04 no iniciado.

## Checkpoint H05.04 · F11/P12/P13

**25-12-2026.** Rama `h05/complementarias`, base `0ec5c853375d8e1a06706a135bb4d2782e9dfee1`.

- Open-Meteo Geocoding, sin clave para uso no comercial, aporta contexto de lugar. Solo se consulta manualmente `sede`; sugerencias similares se generan desde el catálogo local. No se envía contenido personal.
- P12 automatizado: 4 suites/45 PASS, TypeScript/ESLint y JSON `app.json` PASS. Smoke real HTTP 200 a `Santiago, Chile`: 3 resultados; muestra anonimizada en [evidencia](evidencias/h05/p12-p13-external-api.txt).
- P13 real a nivel de cliente, mismo query/dispositivo/red: caché apagada 5/5 requests vs caché activa 1 request/4 hits; respuesta equivalente, 2120→424 bytes de payload. Baseline cold 2161 ms/repeat median 1013 ms; optimized cold 239 ms/hit 0 ms según reloj de 1 ms. No implica medición UI nativa.
- Pruebas API son simuladas salvo los smoke/benchmark HTTP explícitos. Sin build ni runtime móvil. P13 end-to-end parcial.
- Open-Meteo: uso no comercial, cuota gratuita, logs de IP/URL, sin SLA; el proveedor está aislado, pero no hay proxy/cambio remoto. Nominatim se rechazó por sus restricciones públicas de cambio y cuota.
- Docker no se reparó; P11 pgTAP/REST pendiente. H05.05 no iniciado; sin merge.

## Checkpoint H05.05 · Compartir eventos

**25-12-2026.** Rama `h05/complementarias`, basada en H05.04 `92dc1b38c21e8eb9a6aba336c56e969c614caec0`.

- **F12:** desde el detalle de una actividad publicada se muestra una vista previa y la hoja nativa de React Native `Share`. El mensaje se construye con título, descripción pública, inicio/fin formateados en `America/Santiago` y ubicación (`lugar`/`sede`). No adjunta enlaces ni lee/serializa ID, organizador, asistentes, inscripción, QR, credenciales u otros datos personales.
- **P14 automatizado:** `tests/event-share.test.tsx` cubre whitelist, exclusiones sintéticas, estado publicado, previsualización, cancelación antes del selector, respuesta `dismissedAction`, error nativo genérico y ausencia de mutación del evento. `tests/screens.test.tsx` cubre la acción en ficha publicada y su ausencia en borrador.
- Jest focal: `NODE_ENV=test npm test -- --runInBand tests/event-share.test.tsx tests/screens.test.tsx` · 2 suites/34 pruebas PASS. `NODE_ENV=test npm run typecheck` PASS; `NODE_ENV=test npm run lint` PASS. [Evidencia P14](evidencias/h05/p14-compartir-eventos.txt).
- La prueba nativa de `Share.share` usa un mock. No se abrió una hoja del sistema, no se eligió un destino ni se verificó entrega, cancelación real o retorno de una app externa. P14 nativo sigue pendiente; no hubo build Android/iOS.
- Sin dependencias ni cambios de esquema, sincronización o H05.04. P11 pgTAP/REST continúa pendiente por el bloqueo Docker existente. No merge; véase el checkpoint H05.06 siguiente.

## Checkpoint H05.06 · F13/P07/P11/P15 · Seguridad y accesibilidad

**25-12-2026.** Rama `h05/complementarias`, basada en H05.05 `fa0577d99d7d48d56af273953f1abdf04fc524dc`.

- Revisión estática de autenticación, rol organizador, premium/RLS, aislamiento UID, SQLCipher/SecureStore, REST, credenciales, datos externos y Share. No se encontró otro bypass de autorización demostrable. Reutilizadas evidencias H01–H04/H05; no se repitieron servicios no afectados.
- **SEC-01 · baja:** el título del evento en notificaciones locales podía revelar participación en pantalla bloqueada. P04 ahora usa copy genérico; regresión en `tests/local-reminders.test.ts`.
- **SEC-02 · media:** falla de limpieza de avisos detenía `signOut`; el cierre ahora se intenta en `finally`. Regresión en `tests/screens.test.tsx`.
- **A11Y-01 · alta:** fallos de importación/creación quedaban fuera de pickers nativos. Los mensajes se muestran dentro del modal y se conserva la opción de reintento.
- **A11Y-02 · alta:** los mensajes dinámicos carecían de anuncio VoiceOver. `Message` anuncia errores en iOS; `Status` centraliza estados informativos/polite, y Android conserva live regions.
- **A11Y-03 · media:** `Request` desmontaba controles premium durante guardado/reconsulta. El guardado usa respuesta confirmada; `useQuery` conserva datos solo para el mismo `userId`, sin filas obsoletas, mientras permanecen los controles.
- **A11Y-04/05 · media:** éxito/cancelación ya no se presentan como error; resultado geográfico anuncia número de lugares. Pickers, Share, cambios de acceso y confirmaciones mueven y restauran foco; acciones repetidas de asistencia/QR tienen nombres únicos; filtros exponen `expanded`.
- Jest focal: 7 suites/59 pruebas PASS. TypeScript, ESLint PASS. Contraste, áreas táctiles, escalado y roles se documentan en [evidencia/matriz](evidencias/h05/h05.06-seguridad-accesibilidad.txt).
- P07 sigue parcial: TalkBack previo H01/H02 es limitado; no se ejecutó VoiceOver/TalkBack actual, prueba de locución/foco, pantalla bloqueada ni permisos/dispositivos. P11 sigue parcial por Docker `exec format error`, sin reparar/reintentar; ubicación inversa queda no verificada, sin investigar proveedor. Sin builds/CI/merge; H05.07 no iniciado.

## Checkpoint H05.07 · Cierre consolidado H05.01–H05.06

**25-12-2026.** Rama `h05/complementarias`, base verificada H05.06 `5a7ae718a66b8590e83fbfa654e1d04e815889da`. `main`/`origin/main` `fa8eb375996346c12f16a804135d2a4d9e3af8f7`.

- Estado inicial limpio; `origin/h05/complementarias` coincidía con HEAD. Diferencial revisado para integración, secretos y artefactos. Se detectó una entrada duplicada del plugin `expo-calendar` en `app.json` y se retiró una; el JSON quedó parseable. No había archivos `.env`, claves privadas, bases o binarios de build en el diferencial ni coincidencias con patrones de secretos de alto riesgo.
- Paquetes `expo-calendar` y `expo-notifications` ya pertenecen a los hitos H05.02/H05.03; H05.07 no añade ni modifica dependencias ni arquitectura.
- Jest completo: 15 suites/115 pruebas PASS. TypeScript y ESLint PASS. [Matriz consolidada](evidencias/h05/h05.07-cierre.txt).
- Se preservan límites: P11 pgTAP/REST sigue pendiente por Docker `exec format error`; P07 no aprueba TalkBack/VoiceOver completos; P13 end-to-end, pruebas nativas H05 e iOS nativo H04 continúan pendientes. No se repitieron builds ni pruebas nativas.
- En este checkpoint, H05.07 quedó consolidado en la rama, previo al merge; la integración posterior de PR #2 se registra en H06.00. H06.01 no iniciado.

## Checkpoint H06.00 · Sincronización y cierre documental H05

**25-12-2026.** Árbol limpio al inicio en `h05/complementarias` (`9c8c0cd0dfbcc33c7def4cd23e1bd7b657d662f5`). `git fetch origin`; `git switch main`; `git pull --ff-only origin main` completaron. PR #2 quedó integrado mediante `cb3fbbec5a24692014720219e73bcac71a6db3e3`; local `main` y `origin/main` coinciden. Los siete commits H05 son ancestros de `main`. Se conservaron `h04/ci-maestro` (`69e28ff2bbb39a24b5fbe4e65a692f66a5e23a29`) y `h05/complementarias` (`9c8c0cd0dfbcc33c7def4cd23e1bd7b657d662f5`).

- No se repitieron pruebas H05. Se reutilizan Jest 15 suites/115 PASS, TypeScript y ESLint del cierre H05.07. `git diff --check` PASS para H06.00.
- README queda definido como documento académico principal futuro. H06.05 redactará el documento integral; la posible exigencia de informe independiente se conserva como observación formal, sin asumir aprobación docente.
- Plan actualizado: H06.00 completo; H06.01–H06.06 requieren autorizaciones independientes. H06.01 no iniciado.

## Checkpoint H06.01 · Recuperación operativa Supabase

**25-12-2026.** Rama `main`, commit `c19bd29188aeb26e145296f8cdb0db00d0fcc4cd`; stack temporal separado de H01 y SGPP.

- Docker 29.10.1 Linux amd64, WSL2 v2; Supabase CLI local 3.7.0. Config aislada `agenda-h05-h06-01-20261225` en `D:/Android/Temp/agenda-h06-01-20261225`; no se copió `.env` ni estado `.temp/.branches` de H01.
- PostgreSQL 17.12 respondió `pg_isready`; 4 migraciones registradas. Auth health HTTP 200 y REST root HTTP 200. La prueba pgTAP focal se invocó dos veces antes de la orden de detener; ambas exit 0 y el CLI reportó “All tests successful”, sin conteo de assertions. No se repitió después.
- El error histórico `exec format error` no aparece en los logs guardados del contenedor H01 (exited 0, alcanzó `database system is ready`) ni se reprodujo en el stack temporal. El origen permanece sin confirmar; no se repulled imagen ni reparó Docker.
- Supabase Docker publica API/DB/SMTP en `0.0.0.0`/`[::]`. El script REST requiere loopback; P11 REST queda pendiente. No se modificó el script ni el firewall. H06.01 queda como **recuperación operativa conseguida, aislamiento de red pendiente**.
- Por instrucción de cierre se ejecutó `docker stop` únicamente sobre los cinco contenedores temporales; quedaron `Exited (0)`. Se preservaron config y volúmenes, incluido `supabase_db_agenda-h06-01-20261225` y el antiguo `supabase_db_agenda-universitaria-h01`.
- SGPP PostgreSQL y MongoDB permanecieron `Up (healthy)`; `sgpp_postgres_data` y `sgpp_mongodb_data` intactos. H06.02 no iniciado.

Véase [evidencia H06.01](evidencias/h06/h06.01-supabase-recovery.txt).

## Checkpoint H06.02 · Matriz consolidada, runtime loopback bloqueado

**25-12-2026.** `main`; checkpoint H06.01 publicado en `bbe7604560ec94e856c9a55eaad51548fb43f34f`.

- La matriz [F01–F13/P01–P15](evidencias/h06/matriz-h06.02-f01-f13-p01-p15.txt) se consolidó reutilizando resultados existentes; no se repitió Jest completo ni validaciones nativas.
- La CLI Supabase 3.7.0 instalada no ofrece modo native en `supabase start --help`; `postgres` nativo no está en PATH. La CLI indica Docker/Podman bind all interfaces; el stack H06.01 sigue parado y el REST test exige loopback. No se repitió P11 REST ni se tocó firewall.
- P11 pgTAP focal previo en H06.01 exit 0 con cantidad de assertions no capturada; REST sigue pendiente. P07, P13 móvil, validaciones nativas H05 e iOS H04 siguen limitadas.
- H06.02 parcial; H06.03 no iniciado.

## Checkpoint H06.03 · Consolidación rendimiento, accesibilidad y periféricos

**25-12-2026.** `main`; commit base H06.02 `89686ec695cd4a231230a2bfb2c1161dd1cba148`.

- Rendimiento R9: se reutiliza el benchmark real existente H05.04; no se repitió la API. 5→1 requests y 2120→424 B (80 %), respuestas equivalentes; latencias del cliente Node, sin medir UI móvil.
- Accesibilidad R6: se consolidan heurísticas y datos de contraste/targets/escalado/foco/roles; P07 parcial, P08 sin estudio de participantes. No se ejecutó TalkBack/VoiceOver completo.
- Periféricos R7/F14/F15: se reutiliza evidencia física H03 y Android AVD H01/H02/H03; reportes identifican versiones, APK/Metro, permisos revocados/concedidos, QR/GPS y alternativas. No se repitieron pruebas aprobadas.
- [Evidencia H06.03](evidencias/h06/h06.03-rendimiento-accesibilidad-perifericos.txt) preparada para H06.05; no es un README académico final. H06.04 no iniciado.

## Checkpoint H06.04 · Evaluación académica R1–R9

**25-12-2026.** `main`; commit base H06.03 `1b949ca27d03c5186a57390b61f5ac46799fb257`.

- Se revisaron las ponderaciones provistas en el encargo y la matriz `docs/01`. Los PDF originales citados en `docs/01` no están en el repositorio; no se infieren condiciones adicionales ni puntajes.
- R1–R9 se clasifican por evidencia demostrable en [evaluación H06.04](evidencias/h06/h06.04-evaluacion-rubrica.md); ninguna calificación oficial se asigna. R3 queda parcial porque la comparación final no se incorporó al README académico.
- La matriz cubre F01–F16 y P01–P25, con F02/F09 marcados como excluidos por aclaración docente. Se preservan P11 REST, P07/P08, P13 móvil, validaciones nativas H05 e iOS H04 como pendientes.
- README académico final aún no redactado; H06.05 requiere autorización. La posible obligación de informe Word/PDF separado queda como riesgo formal sin autorización docente para omitirlo.

## Checkpoint H06.05 · README académico definitivo

**25-12-2026.** Rama `main`; actualización exclusivamente documental para la entrega académica.

- Se reemplazó el README operativo/histórico por un documento académico en español de 23 secciones, con índice, comparación tecnológica cualitativa, arquitectura, patrones enlazados al código, modelo de datos, comandos de instalación/ejecución y referencias oficiales.
- Se agregaron cuatro diagramas Mermaid (arquitectura, alta de evento, ER y sincronización) y capturas reales H01–H04, identificadas como históricas; no se presentaron como validación H05/final.
- README cubre R1–R9 con niveles de autoevaluación, F01–F16 y P01–P25; mantiene F02/F09 como excluidos y P07/P08/P11/P13, validaciones nativas H05 e iOS H04 como limitaciones. No se asignaron notas ni se inventaron participantes o benchmarks.
- Versiones y comandos se contrastaron con `package.json`, lockfile, `app.json`, migraciones y scripts. Se documentó que `npm run build` exporta JS, no APK, y que Expo Go no valida SQLCipher.
- README declara que es el documento principal por decisión del equipo. `docs/01` mantiene la referencia a informe separado; no hay autorización docente archivada para omitirlo.
- Actualizados AGENTS, plan H06 y cabecera de `docs/05` para evitar instrucciones/estados contradictorios; los documentos y evidencias anteriores se conservaron.
- No se ejecutaron tests, builds ni GitHub Actions. La verificación de enlaces, imágenes y anchors fue estática; no se ejecutó renderer local de Mermaid.
- H06.06 no iniciado; requiere autorización adicional.

## Checkpoint H06.06 · Auditoría final y preparación de entrega

**25-12-2026.** Rama `main`; base de inicio `fc9e366a720a4c8e860a4bcc7f4fe2db614d032e`. Auditoría estática/documental, sin instalaciones, tests, builds ni GitHub Actions.

- Estado inicial limpio y sincronizado; `main`, `origin/main` y remoto coincidían. Se conservaron `h04/ci-maestro` (`69e28ff2bbb39a24b5fbe4e65a692f66a5e23a29`) y `h05/complementarias` (`9c8c0cd0dfbcc33c7def4cd23e1bd7b657d662f5`).
- Código, manifests/lockfile, config, cuatro migraciones, cuatro pruebas SQL, 16 pruebas Jest, scripts y evidencias se encuentran rastreados. No hay `.env` con secretos, DB, `node_modules`, builds o archivos de llave rastreados; `.env.local` no se leyó y está ignorado.
- `.gitignore` cubre `.env*` (excepto `.env.example`), dependencias, exportaciones, builds y caches locales. No incluye patrón genérico `*.db`/`*.sqlite`; no hay archivo de ese tipo rastreado y el almacenamiento app vive fuera del workspace. No se modificó `.gitignore`.
- README auditado contra código, migrations, scripts, app config y lockfile. Tiene 23 secciones, matrices y cuatro diagramas; GitHub renderiza los diagramas y se verificaron anchors/index y enlace cruzado a pruebas. Capturas H01–H04 permanecen identificadas como históricas.
- Reproducibilidad se revisó estáticamente; no se presenta como instalación limpia. Los `npm run` del README existen en `package.json`. Supabase CLI/Docker conserva limitación de bind no-loopback descrita en H06.01.
- Se preservan resultados históricos: Jest 15 suites/115 PASS, TypeScript/ESLint, REST/pgTAP por hito, P09/P10/C03 Android y P13 5→1 requests / 2120→424 B. No se suman recuentos superpuestos ni se repiten pruebas.
- Limitaciones sin cambio: P07 parcial, P08 sin estudio de participantes, P11 REST pendiente, P13 no móvil e2e, H05 nativo e iOS H04 pendientes; F02/F09 excluidos.
- El repo no contiene los PDF originales citados en `docs/01`. La pauta local exige un informe Word/PDF separado de seis páginas y registra Git/RAR como opciones; el equipo eligió Git. README principal es decisión del equipo, no autorización docente para omitir el informe. No se creó ZIP; el requisito formal del informe queda por confirmar.
- Finalizado H06.06; no se abre otra etapa.

## Checkpoint H01

**23-12-2026 · Agenda universitaria 0.1.0 · Publicado en `main` hasta `9f8ec64`.** La [revisión del aforo y la accesibilidad](03-PLAN-PRUEBAS.md#aforo-y-accesibilidad-en-android) partió de `34ef710`. Se verificaron el [encabezado ampliado y el teclado al navegar con Tab](03-PLAN-PRUEBAS.md#navegación-con-tab-y-texto-ampliado). El correo de recuperación de H01 es distinto del aviso de oferta de H02. El nombre comercial, el estilo final y los datos de entrega siguen abiertos. El [plan completo](08-PLAN-DESARROLLO.md) mantiene el orden y los criterios de salida.

## Entrega local H01

- **Acceso y rutas.** [Navegación protegida](../src/app/_layout.tsx), [registro, sesión y recuperación](../src/app/acceso.tsx), [catálogo](../src/app/index.tsx), [ficha](../src/app/eventos/%5Bid%5D.tsx) y [editor](../src/app/editor.tsx). [Formulario](../src/components/EventForm.tsx), [tarjetas](../src/components/ActivityCard.tsx), [reglas de horario y propietario](../src/events/model.ts) y [consultas](../src/hooks/useRequest.ts).
- **Servicios.** [Cliente local](../src/data/client.ts), [sesión en memoria](../src/data/session.ts), [CRUD y versiones](../src/data/events.ts), [migración de perfiles, permisos y eventos](../supabase/migrations/20261221000000_acceso_y_eventos.sql) y [scripts de preparación y prueba](../scripts/). Solo la administración local habilita organizadores. La app no recibe una clave privilegiada.
- **Acceso de demostración (P11).** Las [tres cuentas locales](../README.md#user-content-12-instalación-y-configuración) usan `@agendauniversitaria.com` y conservan sus contraseñas y permisos. El [script de preparación](../scripts/demo.mjs) usa el mismo dominio en bases nuevas. Los correos de recuperación se consultan en Mailpit.
- **Pruebas.** Instalación limpia con `npm ci`, dependencias compatibles, Expo Doctor 20/20, tipos y lint sin errores, dos archivos Jest con 27/27 pruebas y pgTAP 100/100. REST aprobado en P01, P03, P10, P11 y P15 para el alcance del hito. [Resultados](evidencias/h01/verificacion.txt) y [extractos HTTP](evidencias/h01/rest.txt). Se retiraron los datos sintéticos de las pruebas sin eliminar las cuentas de demostración previas.
- **Android.** Exportación Hermes y APK debug `cl.agendauniversitaria.campus` 0.1.0 x86_64 instalada en el AVD AgendaH01, Android 16 (36.1). Se comprobó el flujo con la APK y se usó Expo Go 58.0.7 como segunda sesión. El binario debug carga el JavaScript de Metro; su SHA-256 no identifica por sí solo ese código. No es una compilación de distribución.
- **Límites.** P07 parcial. No se evaluaron iOS, teléfono físico, persistencia al reiniciar, recuperación sin red ni rendimiento. Se detuvieron Metro, el AVD y los contenedores de la prueba. Los volúmenes locales se conservaron.

### Diagnóstico y correcciones

| Observación | Corrección y evidencia |
|---|---|
| Al pulsar Actualizar, una respuesta inmediata del perfil podía dejar la lista vacía sin repetir la consulta. En Expo Go, tras el registro, la ruta se veía pero no había comenzado la consulta inicial. | El [hook](../src/hooks/useRequest.ts) observa el foco de la ruta y distingue los intentos de carga, incluso cuando la respuesta es inmediata. Las [pruebas de pantalla](../tests/screens.test.tsx) cubren foco, revocación, actualización y respuestas tardías. El emulador mostró el catálogo, la nueva sala y la retirada de la gestión. |
| Ninja 1.10.2 rechazó una ruta de objeto de 262 caracteres durante `buildCMakeDebug`. | Compilación en directorio corto con `-Pexpo.android.cmakeObjectPathMax=240`. Gradle 9.4.1 terminó correctamente; no se cambió la configuración del sistema. |
| El cliente debug recibió HTTP 403 al buscar Metro en `10.0.2.2:8081`. | Con puertos ADB invertidos y Metro en localhost se configuró `127.0.0.1:8081` en el menú de desarrollo. La APK abrió el acceso en frío. |

## Registro de avances

| Fecha | Decisión o cambio | Requisito | Evidencia documental | Estado |
|---|---|---|---|---|
| 21-12-2026 | Revisión de la pauta y de EVA3 | R1–R9 | Documentos 01 a 05 | Matriz preparada |
| 21-12-2026 | Aviso docente y elección de Supabase | F02, F04–F06, F09, F16 | Documentos 01, 02, 03 y 06 | Prioridades actualizadas |
| 21-12-2026 | D04 · Autorización para el examen | R1–R3 | [README](../README.md) y guion del informe | Justificación con ejemplos redactada |
| 21-12-2026 | D09 · Alta y habilitación | F10, F13 | Plan de pruebas y contrato REST | Modelo aprobado, implementación pendiente |
| 21-12-2026 | D10–D14 · Cupos, perfiles, oferta y asistencia | F01, F10, F14, F16 | Documentos 06, 07 y 08. Casos P18 a P25 | Acuerdos registrados, pruebas pendientes |
| 22-12-2026 | H01 · Acceso, catálogo, gestión de talleres y permisos | F01, F07, F10, F13, F15 y F16 · R1, R2, R4–R6 y R8 | [P01, P03, P07, P10, P11, P15 y P17](03-PLAN-PRUEBAS.md) | Alcance local comprobado; revisión del equipo pendiente |
| 22-12-2026 | H01 · [Acceso y recuperación](../src/app/acceso.tsx), [agenda](../src/app/index.tsx), [controles](../src/components/ui.tsx), [ilustraciones](../src/assets/), [remitente local](../supabase/config.jsonc) y [correo](../supabase/templates/recuperar.html) | F07, F10 y F13 · R4–R6 | [P07, P11 y P15](03-PLAN-PRUEBAS.md#interfaz-de-h01) · [13 pruebas de pantalla](../tests/screens.test.tsx) aprobadas | Android y Mailpit comprobados. P07 parcial; revisión del equipo pendiente |
| 22-12-2026 | H01 · [Editor](../src/components/EventForm.tsx), [calendario y reloj](../src/components/ScheduleField.tsx), [controles](../src/components/ui.tsx), [iconos](../src/assets/), [horarios y aforo](../src/events/model.ts) y [flujo de publicación](07-FLUJO-EVENTOS.md) | F01 y F07 · R4–R6 y R8 | [P01, P07 y P10 en Android](03-PLAN-PRUEBAS.md#editor-de-actividades) · 33 pruebas de [modelo](../tests/model.test.ts) y [pantallas](../tests/screens.test.tsx) aprobadas | Borrador, revisión, publicación, edición y salida comprobados. P07 parcial. Revisar con el equipo antes de H02. |
| 22-12-2026 | H01 · [Organizadores de demostración](../scripts/demo.mjs) y [correos de acceso](../README.md#user-content-12-instalación-y-configuración) | F10 y F13 · R4–R6 y R8 | [P11 y P15 · Identidad y permisos](03-PLAN-PRUEBAS.md#cuentas-de-demostración) | Dos perfiles actualizados sin duplicar usuarios. Ingreso comprobado en Android con cuentas aisladas. H02 pendiente de aprobación. |
| 23-12-2026 | H01 · [Primer campo incorrecto](../src/components/EventForm.tsx), [selectores](../src/components/ScheduleField.tsx), [tipo](../src/components/Types.tsx), [foco](../src/components/ui.tsx) y [mensajes de cupos](../src/events/model.ts) | F01 y F07 · R4–R6 | [P01 y P07 en Android](03-PLAN-PRUEBAS.md#aforo-y-accesibilidad-en-android), [modelo](../tests/model.test.ts) y [pantallas](../tests/screens.test.tsx): 34/34 | El aviso de aforo queda visible con Gboard al 100 % y al 135 %. P07 parcial: foco de TalkBack observado, sin acreditar locución en español ni teclado físico. |
| 23-12-2026 | H01 · [Encabezado del editor](../src/components/EventForm.tsx), [teclado y foco](../src/components/ui.tsx) y [búsqueda en la agenda](../src/app/index.tsx) | F07 · R4–R6 | [P07 en Android](03-PLAN-PRUEBAS.md#navegación-con-tab-y-texto-ampliado), tipos y lint sin errores, 18/18 [pruebas de pantalla](../tests/screens.test.tsx) | Nombre completo al 135 %. Tab conserva la escritura entre campos y cierra Gboard al pasar a botones. P07 parcial; revisar en teclado físico y con voz en español. |
| 23-12-2026 | H02 · [Reserva, lista y ofertas](06-CONTRATO-REST.md#inscripciones-y-asistencia-desde-la-api-rest), Mi agenda y correo local | F01, F07, F10, F13, F15 y F16 · R4–R6 y R8 | [P02, P07, P10, P15, P17 a P21, P24 y P25](03-PLAN-PRUEBAS.md#h02-reservas-y-espera) | Aprobado el alcance local de H02. Revisar con el equipo. H03 pendiente de autorización. |
| 24-12-2026 | H03 · [Asistencia, QR y ubicación opcional](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos) | F01, F10, F14 y F16 · R4–R6 y R8 | [P15, P16, P21–P23 y P25](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos) · [pgTAP](evidencias/h03/pgtap.txt) · [REST](evidencias/h03/rest.txt) | Cerrado con aceptación principal 100%; QR/GPS Android/iOS confirmados por usuario; límites P16 registrados. |

