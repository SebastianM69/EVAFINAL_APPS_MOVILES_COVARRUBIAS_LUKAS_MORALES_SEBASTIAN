# 04 · Bitácora de decisiones

**23 de diciembre de 2026 · H01 pendiente de revisión del equipo**

## Acuerdos vigentes

- **Producto.** Actividades universitarias, talleres y charlas. Los organizadores habilitados publican. Los estudiantes se inscriben.
- **Base.** Proyecto independiente, con TypeScript, React Native, Expo y el stack útil de EVA3. Reutilizar módulos solo cuando faciliten el trabajo y superen pruebas en el nuevo contexto.
- **Evaluación.** Apuntar a los 100 puntos de la rúbrica adjunta, aplicando las aclaraciones posteriores del docente. Mantener un informe formal de seis páginas además del repositorio.
- **Actualización docente.** Notificaciones en tiempo real y sincronización de datos en tiempo real quedan fuera de evaluación. El calendario recibe poco peso. El profesor aconseja una API REST autenticada con CRUD de eventos.
- **Backend.** Supabase con Auth, PostgreSQL y API REST. Se conserva el stack móvil de EVA3 y se reemplazan los servicios Firebase de esa evaluación.
- **Proceso.** Los resultados de cada hito se acreditan con pruebas de este proyecto. No se inicia H02 antes de la revisión de H01.
- **D04 · Autorización docente.** El equipo confirmó que el profesor admite el stack propuesto para este examen. La justificación y los ejemplos se incorporaron al README.
- **D09 · Habilitación de la cuenta.** Registro inicial como estudiante y habilitación de organizadores directamente en Supabase. La app móvil no incluye panel administrativo.
- **D10 y D11 · Cupos y perfiles.** Aforo limitado y lista de espera. Un organizador puede inscribirse con su cuenta en actividades de otros organizadores.
- **D12 · Oferta.** El primer turno dispone de una hora como máximo para aceptar. La app y el correo electrónico comunican la oferta. Al rechazar o vencer, se atiende el siguiente turno si sigue abierto el plazo.
- **D13 y D14 · Horarios.** Inscripciones y retiros cierran 30 minutos antes del inicio. Desde ese momento hasta el término se registra asistencia por QR o lista manual.

## Checkpoint H01

**23-12-2026 · Agenda universitaria 0.1.0 · Detenido para revisión del equipo.** H01 está implementado y probado en local. H02 no se ha iniciado ni autorizado. La [revisión del aforo y la accesibilidad](03-PLAN-PRUEBAS.md#aforo-y-accesibilidad-en-android) parte de `34ef710` en `main`. Se corrigieron y verificaron el [encabezado ampliado y el teclado al navegar con Tab](03-PLAN-PRUEBAS.md#navegación-con-tab-y-texto-ampliado). P07 sigue parcial. No se publicó la app ni se modificó EVA3.

### Cómo retomar

1. Abrir la raíz que contiene `AGENTS.md`, `package.json`, `src/`, `supabase/` y `docs/`. El [encargo inicial](../00-PLAN-DE-IMPLEMENTACION-INICIAL.md) sirve para contrastar H01, no para volver a generarlo.
2. Revisar la [interfaz actual](03-PLAN-PRUEBAS.md#interfaz-de-h01) y contrastar con el recorrido inicial de [Mis eventos](evidencias/h01/mis-eventos.png), [publicación](evidencias/h01/revision.png), [ficha de estudiante](evidencias/h01/ficha-estudiante.png) y [conflicto de edición](evidencias/h01/conflicto.png).
3. Antes del [arranque local](../README.md#ejecutar-h01-en-local), comprobar si ya están abiertos Metro, el emulador y Supabase. Si están activos los contenedores `h01-review-*`, usar esa instancia local; no iniciar otra sobre el mismo volumen. Conservar `.env.local` y las cuentas. Los talleres de las capturas eran datos de prueba y se retiraron; crear uno nuevo para la demostración.
4. Revisar los límites de P07 y decidir si se requieren ajustes en H01. Esperar aprobación explícita antes de abordar [H02](08-PLAN-DESARROLLO.md). No hay reservas, correo de ofertas ni asistencia implementados.

**H01 · Cuentas de demostración actualizadas.** [Lukas Covarrubias](evidencias/h01/interfaz/explorar-lukas.png) conserva `organizador@agendauniversitaria.com`. [Sebastian Morales](evidencias/h01/interfaz/mis-eventos-sebastian.png) usa `organizador2@agendauniversitaria.com`. La cuenta de estudiante no cambió. Para la demostración, usar las [direcciones actuales](../README.md#preparar-y-probar-los-roles) con las contraseñas existentes.

**Mensaje para la próxima sesión:**

> Retoma Agenda universitaria desde el checkpoint H01 de `docs/04-BITACORA.md`. Lee `AGENTS.md` y el README. Contrasta el estado actual con las evidencias y muéstrame los avances para revisión. No inicies H02 sin mi autorización.

### Estado de los hitos

| Hito | Estado | Próxima comprobación |
|---|---|---|
| H01 · Acceso y CRUD | Implementado y probado en Android y Supabase local | Revisión del equipo antes de autorizar H02 |
| H02 · Inscripción y espera | Especificado | Prueba del último cupo, reloj de oferta y correo local |
| H03 · Asistencia | Especificado | Control por QR y lista con un único registro |
| H04 · Recuperación | Planificado | Reinicio, edición sin red y resolución de conflictos |
| H05 · Complementos | Planificado | Elegir proveedor externo y función premium antes de implementarlos |
| H06 · Evaluación | Planificado | Revisar los nueve indicadores y el informe de seis páginas |

Mailpit recibió el correo de recuperación de una cuenta sintética. Esto no acredita el correo de ofertas de H02. El nombre comercial, el estilo final y los datos de entrega siguen abiertos. El [plan completo](08-PLAN-DESARROLLO.md) mantiene el orden y los criterios de salida.

## Entrega local H01

- **Acceso y rutas.** [Navegación protegida](../src/app/_layout.tsx), [registro, sesión y recuperación](../src/app/acceso.tsx), [catálogo](../src/app/index.tsx), [ficha](../src/app/eventos/%5Bid%5D.tsx) y [editor](../src/app/editor.tsx). [Formulario](../src/components/EventForm.tsx), [tarjetas](../src/components/ActivityCard.tsx), [reglas de horario y propietario](../src/events/model.ts) y [consultas](../src/hooks/useRequest.ts).
- **Servicios.** [Cliente local](../src/data/client.ts), [sesión en memoria](../src/data/session.ts), [CRUD y versiones](../src/data/events.ts), [migración de perfiles, permisos y eventos](../supabase/migrations/20261221000000_acceso_y_eventos.sql) y [scripts de preparación y prueba](../scripts/). Solo la administración local habilita organizadores. La app no recibe una clave privilegiada.
- **Acceso de demostración (P11).** Las [tres cuentas locales](../README.md#preparar-y-probar-los-roles) usan `@agendauniversitaria.com` y conservan sus contraseñas y permisos. El [script de preparación](../scripts/demo.mjs) usa el mismo dominio en bases nuevas. Los correos de recuperación se consultan en Mailpit.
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
| 22-12-2026 | H01 · [Organizadores de demostración](../scripts/demo.mjs) y [correos de acceso](../README.md#preparar-y-probar-los-roles) | F10 y F13 · R4–R6 y R8 | [P11 y P15 · Identidad y permisos](03-PLAN-PRUEBAS.md#cuentas-de-demostración) | Dos perfiles actualizados sin duplicar usuarios. Ingreso comprobado en Android con cuentas aisladas. H02 pendiente de aprobación. |
| 23-12-2026 | H01 · [Primer campo incorrecto](../src/components/EventForm.tsx), [selectores](../src/components/ScheduleField.tsx), [tipo](../src/components/Types.tsx), [foco](../src/components/ui.tsx) y [mensajes de cupos](../src/events/model.ts) | F01 y F07 · R4–R6 | [P01 y P07 en Android](03-PLAN-PRUEBAS.md#aforo-y-accesibilidad-en-android), [modelo](../tests/model.test.ts) y [pantallas](../tests/screens.test.tsx): 34/34 | El aviso de aforo queda visible con Gboard al 100 % y al 135 %. P07 parcial: foco de TalkBack observado, sin acreditar locución en español ni teclado físico. |
| 23-12-2026 | H01 · [Encabezado del editor](../src/components/EventForm.tsx), [teclado y foco](../src/components/ui.tsx) y [búsqueda en la agenda](../src/app/index.tsx) | F07 · R4–R6 | [P07 en Android](03-PLAN-PRUEBAS.md#navegación-con-tab-y-texto-ampliado), tipos y lint sin errores, 18/18 [pruebas de pantalla](../tests/screens.test.tsx) | Nombre completo al 135 %. Tab conserva la escritura entre campos y cierra Gboard al pasar a botones. P07 parcial; revisar en teclado físico y con voz en español. |
