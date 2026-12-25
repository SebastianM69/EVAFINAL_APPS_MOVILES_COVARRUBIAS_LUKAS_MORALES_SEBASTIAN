# 08 · Orden de desarrollo y criterios de cierre

**Estado de hitos.** H01–H05 están integrados en `main` por PR #2, merge `cb3fbbec5a24692014720219e73bcac71a6db3e3`; local `main` y `origin/main` coincidían al iniciar H06.05. Se conservan `h04/ci-maestro` (`69e28ff2`) y `h05/complementarias` (`9c8c0cd0`). H06.01 dejó el stack temporal detenido y el aislamiento de red pendiente. H06.02–H06.04 consolidaron la matriz funcional, evidencias y evaluación. H06.05 completó el README académico de 23 secciones y sus matrices/diagramas; P11 REST, P07/P08, P13 móvil y validaciones nativas H05/iOS H04 siguen limitadas. H06.06 no iniciado.

| Hito | Qué se podrá hacer al cerrar | Prueba de salida |
|---|---|---|
| H01 · Acceso y eventos | Iniciar sesión, distinguir permisos, gestionar un borrador y publicar o cancelar un taller | El CRUD funciona contra Supabase. Una cuenta de estudiante y un organizador ajeno no pueden modificar el taller. Una edición obsoleta no sobrescribe cambios |
| H02 · Reserva y espera | Consultar cupos, inscribirse, retirarse, gestionar la fila con ofertas de hasta una hora, recibir el aviso en la app y por correo, y acceder a Mi agenda | La prueba de dos solicitudes por el último cupo mantiene el aforo. Un retiro respeta el orden, los reintentos no duplican reservas y el buzón local recibe el aviso. Probar el límite de 30 minutos antes del inicio |
| H03 · Asistencia y periféricos | Ver el QR personal, escanear desde la lista del evento, marcar manualmente y sugerir ubicación por GPS | No se registra asistencia doble ni de otro evento. La lista y la dirección manual funcionan sin los permisos de cámara y ubicación |
| H04 · Persistencia y recuperación | Conservar agenda y ediciones sin red, reiniciar y sincronizar al reconectar | Una edición se publica como máximo una vez. La revocación de permisos y los conflictos se informan sin perder el borrador. El cambio de cuenta aísla datos |
| H05 · Funciones complementarias | H05.01 preferencias/premium, H05.02 recordatorios F03/P04, H05.03 calendario F04/F05/F06, H05.04 API de lugares/recomendaciones F11, H05.05 compartir eventos F12, H05.06 seguridad y accesibilidad F13, H05.07 cierre consolidado | Jest completo 15 suites/115 PASS; TypeScript/ESLint PASS. P07 parcial; P11 pgTAP focal exit 0, REST loopback pendiente; P13 end-to-end y validaciones nativas H05/iOS H04 pendientes |
| H06.00 · Sincronización y cierre de H05 | Sincronizar `main`, confirmar la integración H05 y consolidar documentación/pending evidence | `HEAD == origin/main`; siete commits H05 integrados; ramas H04/H05 preservadas; documentación y `git diff --check` PASS |
| H06.01 · Entorno Supabase y Docker | Recuperación operativa en scratch aislado | Postgres 17.12 y 4 migraciones; Auth/REST health HTTP 200; pgTAP focal exit 0; REST P11 queda pendiente por bind no-loopback. Stack temporal detenido; volúmenes preservados. |
| H06.02 · Validación funcional consolidada | Consolidar F01–F13/P01–P15, reutilizar evidencia aprobada y ejecutar solo pendientes viables | Matriz con plataforma, método, resultado, evidencia y límite; REST P11 sigue loopback-pendiente y no se repite suite completa |
| H06.03 · Rendimiento, accesibilidad y usabilidad | Consolidar medición P13 y evidencia accesible/periféricos ya existentes; complementar solo cuando se autorice y sea viable | H06.03 evidencia consolidada en `evidencias/h06/h06.03-rendimiento-accesibilidad-perifericos.txt`; P07/P08 y validaciones nativas siguen pendientes, sin afirmar aprobación de lectores |
| H06.04 · Evaluación contra la rúbrica | Revisar R1–R9 y asociar cada criterio a evidencia | Completado: matriz R1–R9, F01–F16, P01–P25 y contenidos README en `docs/evidencias/h06/h06.04-evaluacion-rubrica.md`; sin notas oficiales |
| H06.05 · README académico integral | Redactar README como documento académico principal | Completado en `README.md`: 23 secciones, matriz R1–R9/F01–F16/P01–P25, diagramas, capturas históricas etiquetadas, comandos y límites; `git diff --check` PASS; sin repetir pruebas |
| H06.06 · Auditoría y entrega definitiva | Revisar artefactos, seguridad y paquete final | Entrega instalable y documental con checksums/evidencias; sin secretos ni archivos accidentales |

**Autorización por etapa.** Cada etapa H06.01–H06.06 se ejecuta de forma independiente, solo después de autorización expresa. H06.00–H06.05 completadas dentro de sus alcances y límites; no iniciar H06.06 sin autorización expresa.

## Decisión documental

El README será el documento académico principal y sustituye el informe independiente como entregable previsto. Si la pauta original exige un archivo separado, conservar ese punto como riesgo formal y verificarlo; no existe autorización docente registrada para ignorar esa exigencia. La redacción integral corresponde solo a H06.05; H06.00 actualiza estado y plan, no redacta el README final.

## Pendientes priorizados por impacto de rúbrica

1. **P11 · seguridad/premium:** pgTAP focal reportó PASS; REST RLS/RPC permanece sin ejecutar porque la CLI Docker publica 0.0.0.0 y el smoke requiere loopback. Resolver el aislamiento aprobado en H06.02.
2. **P07/P15 · accesibilidad y autorización:** cerrar recorridos nativos TalkBack/VoiceOver y validar permisos/roles en servicio.
3. **P13 y nativo H05:** medir flujo móvil end-to-end; validar recordatorios, calendario y Share en dispositivos.
4. **iOS H04:** completar validación nativa de SQLCipher, SecureStore, sesión y conflictos.
5. **R1–R9/entrega:** asociar evidencia real por criterio y revisar formato académico de la pauta.

## Navegación y componentes

En H01 el nombre de trabajo es **Agenda universitaria**. La propuesta conserva una única navegación para todas las cuentas. Cada sección aparece cuando tiene acciones operativas.

| Vista | Contenido principal | Acción primaria |
|---|---|---|
| Acceso | Correo, contraseña, registro, errores y recuperación | Iniciar sesión |
| Explorar | Lista por fecha, búsqueda y filtro de tipo. Cada fila muestra hora, sede y disponibilidad cuando esté implementada | Abrir la ficha |
| Detalle | Datos del taller, horario, lugar, cupos, estado personal y última actualización | Según el contexto, inscribirse, entrar a la lista, ver el QR o gestionar el evento |
| Mi agenda | Ofertas con plazo, confirmadas y en espera, con acceso a historial y cancelaciones | Aceptar o rechazar una oferta, ver el QR o retirarse antes del cierre |
| Mis eventos | Solo organizadores. Borradores, publicados e historial propios | Crear actividad o abrir su gestión |
| Asistencia | Lista restringida al titular habilitado, búsqueda, presentes y pendientes | Escanear QR o marcar manualmente |
| Perfil | Datos personales, preferencias, acceso premium y sesión | Editar preferencias o cerrar sesión |

Usar una ficha de evento compartida. Un organizador gestiona sus propias actividades y participa como asistente en las ajenas. Colocar la fecha, la sala y la acción principal antes de los detalles secundarios. Mantener texto explícito para disponibilidad y estados, además del color.

## Estado tras integración H05

PR #2 integró H05 mediante `cb3fbbec5a24692014720219e73bcac71a6db3e3`; local `main` y `origin/main` se sincronizaron. Se conservan `h04/ci-maestro` y `h05/complementarias` como respaldo. H06.01 dejó servicios temporales detenidos; loopback y P11 REST pendientes. H06.02 matriz, H06.03 evidencia, H06.04 evaluación y H06.05 README están documentados. H06.06 no iniciado; esperar autorización expresa.

## Trabajo transversal

- **Calidad desde H01.** Probar cada regla junto al cambio. Cubrir estados de carga, error, vacío y reintento. Ejecutar controles de tipos, estilo y pruebas rápidas en cada hito.
- **Accesibilidad.** Revisar etiquetas, foco, contraste y texto aumentado al incorporar cada pantalla. Repetir el recorrido con lector y teclado. Guardar hallazgos y correcciones.
- **Pruebas móviles.** Comenzar por un recorrido reducido y estable. No lanzar repetidamente una matriz completa para resolver una falla aislada. Separar las pruebas físicas de cámara y GPS de la cobertura simulada. Documentar plataforma, versión y compilación.
- **Rendimiento.** Desde H01 conservar una consulta base sobre datos sintéticos reproducibles. Antes de optimizar la agenda, medirla con los mismos datos que se usarán en P13.
- **Evidencias.** Por hito registrar versión del código, entornos, pruebas ejecutadas, resultado, límites y una captura o respuesta saneada. Los comprobantes de un hito anterior no acreditan funciones agregadas después.

## Decisiones que se pueden tomar después de H01

El estilo visual definitivo, el nombre comercial, la fuente de información externa, el detalle del calendario y la función premium pueden definirse antes de sus respectivos hitos. Como propuesta para premium, evaluar un resumen personal de participación por período y categoría, calculado en el servidor sobre la asistencia de la propia cuenta. El acceso premium no modifica el turno, los cupos, el acceso al QR ni los permisos de publicación.

El equipo deberá confirmar la fecha límite en la plataforma y los datos de portada para cerrar la entrega. Estos elementos no impiden desarrollar el recorrido inicial.
