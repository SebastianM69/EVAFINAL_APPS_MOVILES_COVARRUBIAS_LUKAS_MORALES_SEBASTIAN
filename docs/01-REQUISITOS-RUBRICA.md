# 01 · Requisitos del examen y evidencias para obtener el puntaje máximo

**Desarrollo de Aplicaciones Móviles · Examen transversal · IP San Sebastián**

**Producto acordado** · Agenda de talleres, charlas y otras actividades universitarias. Solo los organizadores habilitados publican y los estudiantes se inscriben.

El equipo busca alcanzar el descriptor sobresaliente en cada uno de los nueve indicadores. La rúbrica sitúa ese nivel entre 90 % y 100 %. La meta de trabajo es 100/100 y la calificación corresponde al docente.

## Qué cambia con el aviso del profesor

El docente informó que podrían circular versiones distintas del examen en EVA. La matriz conserva la rúbrica adjunta y aplica las siguientes precisiones a la versión de eventos. No se ha comunicado una nueva distribución de puntos.

| Tema | Indicación del profesor | Decisión de planificación |
|---|---|---|
| Notificaciones en tiempo real | Fuera de evaluación | Retirar el envío push remoto y sus pruebas de los criterios de cierre. Evaluar aparte el recordatorio local solicitado en el PDF. |
| Sincronización de datos en tiempo real | Fuera de evaluación | Omitir suscripciones en vivo y pruebas de propagación inmediata entre equipos. Conservar el guardado local y el envío de pendientes al reconectar. |
| Calendario | Peso bajo por su complejidad | Reservar una integración acotada y comprobable. Declarar con precisión el proveedor, el sentido de los cambios y los límites. |
| API REST con autenticación y CRUD de eventos | Recomendación explícita | Dar prioridad al flujo completo con permisos verificables. Supabase y AWS Amplify son opciones mencionadas, sin proveedor impuesto. |

**Elección tecnológica autorizada.** El equipo confirmó por separado que el profesor aprobó el uso de TypeScript, React Native y Expo para el examen. El [README](../README.md) presenta los motivos, los costos de la elección y cinco ejemplos del taller «Introducción a Git».

## Cómo leer esta matriz

El puntaje corresponde a la rúbrica recibida. Las pruebas, los componentes y los ejemplos de experiencia de usuario son propuestas del equipo. La [cobertura verificada en H01](03-PLAN-PRUEBAS.md) procede del proyecto del examen. Un resultado parcial no acredita el indicador completo.

| ID | Indicador | Máx. | Evidencia que conviene presentar al evaluador |
|---|---|---:|---|
| R1 | Fundamentos, arquitectura y terminología | 10 | Explicar con un diagrama la creación de un evento desde el formulario hasta la respuesta de la API REST y el refresco de la agenda. Distinguir React, React Native, Expo, rutas, estado, almacenamiento y API. Enlazar una implementación concreta. |
| R2 | Patrones del framework | 12 | Mostrar composición de componentes, flujo de datos en un sentido y un hook propio. Explicar el problema, la solución y una prueba de cada ejemplo. Distinguir los patrones de React de los de persistencia. |
| R3 | Comparación de frameworks | 12 | Comparar React, Angular y Vue para la misma pantalla. Contrastar por separado React Native con Expo e Ionic React con Capacitor, considerando UI, periféricos, pruebas, accesibilidad, esfuerzo y límites. |
| R4 | Diseño visual | 12 | Capturas equivalentes de agenda, ficha y formulario. Anotar jerarquía, balance, contraste medido, repetición del espaciado y proporción con texto normal y ampliado. |
| R5 | Componentes e interacción | 12 | Demostrar una misma familia de botones, menús, formularios, listas y navegación. Mostrar estados de carga, vacío, error, deshabilitado, foco y reintento. |
| R6 | Facilidad de uso | 12 | Registrar tareas realizadas por personas, dificultades observadas, cambios y repetición de la prueba. Incluir lector de pantalla, teclado y una recuperación sin red. |
| R7 | Periféricos y rendimiento | 10 | Demostrar periféricos útiles para el evento. Medir tiempo de respuesta y probar permiso concedido, denegado, revocado y alternativa manual. Verificar liberación de recursos. |
| R8 | Servicios web y API | 10 | Demostrar autenticación, alta, consulta, modificación y eliminación reales por HTTP. Mostrar permisos denegados, validación del contrato, manejo de errores y una fuente externa de información. |
| R9 | Optimización de API | 10 | Comparar antes y después con el mismo dispositivo, datos, red y recorrido. Registrar peticiones, volumen transferido cuando sea medible y tiempo hasta mostrar datos útiles. Probar que el resultado es equivalente. |
| | **Total** | **100** | **Fundamentos y comparación 34 · Interfaz y usabilidad 36 · Periféricos 10 · API 20** |

La evaluación vale el 60 % de la nota final. La [decisión D04](02-DECISIONES-ARQUITECTURA.md) registra la alternativa autorizada a Ionic y Capacitor. Los criterios R1, R2 y R3 se demostrarán con arquitectura, patrones y comparación de tecnologías aplicados al mismo recorrido.

La evaluación consolidada H06.04, con el nivel demostrable, evidencia y límites por indicador, está en [matriz R1–R9 y cobertura](evidencias/h06/h06.04-evaluacion-rubrica.md). No asigna puntajes oficiales.

## Trazabilidad H04 frente a R1–R9

Los IDs y máximos son los de la rúbrica original de la tabla anterior; esta matriz no estima ni asigna puntajes. Separa la evidencia H04 de resultados anteriores y de plataformas no ejecutadas. Las correcciones de conflictos, rebase e HTTP 5xx están documentadas en [F01–F04](evidencias/h04/f01-f04-corrections.txt); los hallazgos P1 del diferencial se cerraron en [esta evidencia](evidencias/h04/review-p1-followups.txt); la Release SQLCipher raw sigue en [C03](evidencias/h04/c03-sqlcipher.txt).

| R | Implementación verificable | Evidencia | Plataforma | Brecha actual |
|---|---|---|---|---|
| R1 · Fundamentos (10) | TypeScript, React Native/Expo; almacenamiento local cifrado, outbox y sincronización por cuenta | [Arquitectura](02-DECISIONES-ARQUITECTURA.md), [P09/P10](evidencias/h04/p09-p10.txt), [C03](evidencias/h04/c03-sqlcipher.txt) | Código común; runtime Android | El informe final aún debe explicar el recorrido de extremo a extremo y distinguir framework de decisiones de persistencia |
| R2 · Patrones (12) | Componentes React, servicios de sincronización, cambios tipados y resolución explícita de conflicto | [offline-sync.test.ts](../tests/offline-sync.test.ts), [screens.test.tsx](../tests/screens.test.tsx) | Jest con dobles; Android real para P09/P10 | Vincular ejemplos concretos al informe y sus pruebas; sin runtime iOS |
| R3 · Comparación (12) | README justifica RN/Expo frente a alternativas; el informe contiene guion comparativo | [README](../README.md), [guion](05-INFORME.md) | Documental | La comparación final equivalente entre React/Angular/Vue e Ionic/Capacitor aún debe desarrollarse y sustentarse |
| R4 · Diseño visual (12) | Estados de borrador pendiente, conflicto y versión confirmada; interfaz de agenda/ficha | [capturas P09/P10](evidencias/h04/p09-p10.txt) | Android/AVD | No hay revisión visual/usabilidad equivalente en iOS ni estudio formal de H04 |
| R5 · Componentes (12) | Formularios, agenda, gestión de borradores y controles de conflicto; recuperación offline | [pantallas](../tests/screens.test.tsx), [C02/C03](evidencias/h04/g03-g04-apk-autonoma.txt) | Jest con dobles y Maestro Android | Evidencia funcional Android disponible; interacción nativa iOS no ejecutada |
| R6 · Usabilidad (12) | Recorrido de tareas offline y cambio de cuenta probado; mensajes de pendiente/conflicto visibles | [C02](evidencias/h04/g03-g04-apk-autonoma.txt), [P09/P10](evidencias/h04/p09-p10.txt) | Android/AVD | No se realizó estudio de usabilidad H04 con participantes ni evaluación formal de lector/teclado de este hito |
| R7 · Periféricos/rendimiento (10) | Periféricos y permisos acreditados en H03; H04 verifica persistencia/SQLCipher, no introduce periféricos | [H03](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos), [C03](evidencias/h04/c03-sqlcipher.txt) | Android/iOS para confirmaciones H03; Android para C03 | No existe medición H04 de rendimiento ni prueba física de iOS H04 |
| R8 · API REST (10) | REST autenticado, sync única, conflicto CAS, cuenta aislada; CRUD de H01–H03 reutilizado | [P09/P10 REST](evidencias/h04/p09-p10.txt), [contrato](06-CONTRATO-REST.md) | Android contra Supabase H04 local aislado | No se acredita un backend de producción ni runtime iOS H04; no eran parte de estas pruebas locales |
| R9 · Optimización API (10) | No se atribuye mejora sin medición | [P13 y método de medición](03-PLAN-PRUEBAS.md#c%C3%B3mo-medir-sin-sesgar-el-resultado) | No medida | Falta una comparación antes/después con la misma carga y dispositivo, incluyendo solicitudes, bytes y tiempo hasta contenido útil |

### Alcance de iOS nativo H04

En los nueve indicadores y las condiciones preservadas de la matriz no aparece como requisito separado un build/runtime nativo iOS para H04. La prueba nativa de iOS se trata aquí como cobertura complementaria de plataforma, no como una décima condición ni puntaje adicional. La evidencia actual es solo [export JS y prebuild/autolinking](evidencias/h04/ios-export.txt); no hubo `pod install`, build, simulador ni runtime iOS de SQLCipher/Auth/P09/P10. Los PDF originales están fuera del paquete de trabajo; esta conclusión se limita a la matriz y al plan conservados en el repositorio.

### Trazabilidad H05.01 · F10/P11

| Alcance | Evidencia actual | Estado y límite |
|---|---|---|
| Perfil y preferencias | `src/app/perfil.tsx`; `tests/profile.test.tsx`; pruebas focales 31/31; TypeScript y ESLint PASS | UI probada con dobles; la persistencia REST y el aislamiento de perfiles no se validaron en Supabase. |
| Acceso premium y revocación | `supabase/migrations/20261225120000_premium_resumen.sql`; `supabase/tests/database/h05_premium.test.sql`; `scripts/h05-premium.mjs` | RPC y permisos revisados; pgTAP y REST sin resultado porque el stack aislado no inició. No declarar autorización o revocación del servicio como aprobadas. |
| Alta, roles y sesión | Evidencia P11 previa de H01 en [plan de pruebas](03-PLAN-PRUEBAS.md) | Reutilizada, no repetida; no acredita las funciones nuevas de H05.01. |
| Cobertura nativa | No se compiló ni ejecutó Android/iOS nativo para H05.01 | Runtime nativo no validado. |

**Estado F10/P11 de H05.01: parcial.** La evidencia de servicio pendiente impide declarar aprobado el control premium de extremo a extremo. Véase [resultado y límites](evidencias/h05/p11-preferencias-premium.txt).

### Trazabilidad H05.02 · F03/P04

| Aspecto | Evidencia | Resultado y límite |
|---|---|---|
| Preferencia y permiso | `src/app/perfil.tsx`; `src/data/profile.ts`; `tests/profile.test.tsx` | El permiso se solicita al activar; si se deniega, la preferencia no se activa. Verificado en UI simulada. |
| Programación y ciclo de vida | `src/data/local-reminders.ts`; `tests/local-reminders.test.ts`; `tests/screens.test.tsx` | 42/42 pruebas focales cubren anticipación, reintento sin duplicados, cambio de hora, cancelación, baja y cuenta. Expo Notifications está limitado a avisos locales. |
| Aislamiento | Metadatos de notificación por UID y limpieza al cerrar sesión | La regresión automatizada verifica que una cuenta no conserve los avisos de otra. No prueba el estado real del sistema operativo. |
| Runtime nativo | [Expo Notifications SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) | No se compiló ni ejecutó Android/iOS; no se acredita entrega real, permisos nativos ni programación del sistema. |

**Estado F03/P04:** lógica automatizada PASS; entrega nativa pendiente. Véase [evidencia y límites](evidencias/h05/p04-recordatorios-locales.txt).

### Trazabilidad H05.03 · F04/F05/F06 · P05/P06

| Requisito | Implementación | Evidencia y límite |
|---|---|---|
| F04/P05 · añadir y actualizar | Botón aditivo en la ficha; calendario elegido; vínculo local por UID/evento; al repetir se actualiza el mismo ID nativo. | Jest verifica creación y actualización con doble. No se validó ningún calendario real. |
| F05/P06 · importar en agenda privada | Selector por calendario/mes; persiste solo la entrada elegida en SecureStore por UID. Reimportar actualiza, no duplica. No copia notas ni asistentes ni envía datos a Supabase. | Jest verifica selección, duplicado, privacidad y aislamiento con dobles. No se probó en un dispositivo. |
| F06 · fecha, zona y día completo | Conserva fechas, zona horaria y `allDay`; la presentación usa la zona del evento y no desplaza la fecha local. | Casos automatizados PASS; comportamiento EventKit/CalendarProvider real pendiente. |
| Permisos | Se solicitan solo al iniciar una acción. Denegar deja intactas las inscripciones. | Denegación simulada PASS; diálogo y permisos nativos no ejecutados. |

**Estado:** lógica P05/P06 automatizada; validación nativa pendiente. Véase [evidencia y límites](evidencias/h05/p05-p06-calendario.txt).

### Trazabilidad H05.04 · F11/P12/P13

| Requisito | Estado | Evidencia y límite |
|---|---|---|
| F11 · información de lugar | Open-Meteo Geocoding manual por sede pública; sugerencias similares provienen del catálogo local por tipo/sede. | Sin clave. Aporta ciudad/región, coordenadas y zona horaria; no es búsqueda detallada de salas/POI. No se envían título, descripción ni UID. |
| P12 · contrato y errores | 45/45 pruebas focales; respuesta real HTTP 200 adjunta. | Dobles prueban respuesta válida, inválida, vacía, lenta y errores HTTP. El smoke real es de cliente Node, no runtime móvil. |
| P13/R9 · optimización | Comparación real cache desactivada/activada: 5→1 solicitudes por cinco consultas idénticas, payload 2120→424 bytes, respuesta equivalente. | Medición de cliente HTTP; no mide tiempo visual ni runtime móvil. P13 integral sigue parcial. |
| Fuente y privacidad | Open-Meteo/GeoNames CC BY 4.0, gratuito sin clave para uso no comercial. | Cuotas, logs de IP/URL y ausencia de SLA documentados en [evidencia](evidencias/h05/p12-p13-external-api.txt). |

**Estado:** P12 automatizado con un resultado real; P13 medido en el cliente, no aprobado end-to-end.

### Impacto académico y acciones para sobresaliente

No se calcula una nota estimada. Las brechas documentales/de evidencia con mayor impacto potencial son R3 (comparación final), R6 (usabilidad con participantes) y R9 (medición reproducible de optimización); R7 también requiere separar evidencia de periféricos y rendimiento. Para defender el descriptor sobresaliente: cerrar el informe comparativo, ejecutar y documentar tareas de usabilidad con consentimiento, completar P13 con condiciones idénticas y conservar resultados por plataforma. La falta de runtime iOS H04 se presenta como límite de cobertura, no como incumplimiento demostrado de un indicador explícito.

## Cobertura de las instrucciones

Los identificadores siguientes son internos. Las asociaciones con la rúbrica facilitan la revisión y no asignan puntos adicionales. Los componentes concretos que se sugieren como ejemplo quedan sujetos a las decisiones de producto.

| ID | Capacidad solicitada | Condición observable de aceptación | Rúbrica | Pruebas |
|---|---|---|---|---|
| F01 | Gestión de eventos e inscripciones | El organizador habilitado crea, consulta, modifica y elimina un evento propio de prueba. Publica otro, recibe inscripciones y lo cancela. El participante puede inscribirse, retirarse o esperar un cupo. Aplicar el cierre y el registro de asistencia. | R4–R6, R8 | P01–P03, P18–P25 |
| F02 | Avisos en tiempo real | Fuera de evaluación por aclaración docente. El plan no exige push remoto. | Fuera de evaluación | Excluido |
| F03 | Recordatorio local de proximidad | Conservar como función local del PDF. Si el usuario lo habilita, reprogramar al actualizar y retirar al cancelar. | R5, R6 | P04 |
| F04 | Calendario externo, peso bajo | Agregar el taller al calendario elegido y actualizar esa misma entrada a petición del usuario. Identificar la cuenta y el alcance probado. | R6, R8 | P05 |
| F05 | Importación de calendario, peso bajo | Importar una actividad elegida a la agenda privada y evitar duplicados. Documentar qué calendarios se probaron realmente. | R5, R8 | P06 |
| F06 | Automatización de calendario y avisos aplicables | Probar programación de recordatorios locales y el tratamiento de entradas de calendario. Distinguir dobles de prueba y dispositivo. Excluir push remoto. | R6, R8 | P04–P06 |
| F07 | Lectores de pantalla, teclado y usabilidad | Completar las tareas esenciales con lector y teclado, foco visible y acciones identificables. Registrar problemas, mejoras y repetición. | R4–R6 | P07, P08 |
| F08 | Uso sin red y reconexión | Guardar desconectado, cerrar, volver a abrir y reconectar. El evento aparece una sola vez y se informa el estado real de sincronización. | R5, R6, R8 | P09 |
| F09 | Datos entre dispositivos en tiempo real | Fuera de evaluación por aclaración docente. La actualización mediante consulta REST se comprueba por separado. | Fuera de evaluación | Excluido |
| F10 | Autenticación, perfil, preferencias y acceso premium | Registrar una cuenta de estudiante, comprobar la habilitación externa de organizadores, iniciar y cerrar sesión, actualizar preferencias y demostrar una función premium con acceso concedido y denegado. El control se valida en un servicio de confianza. | R5, R6, R8 | P11 |
| F11 | API de información adicional | Mostrar datos útiles de un lugar y recomendaciones de eventos similares. Explicar fuente, autorización, límites y respuesta ante errores. | R8, R9 | P12, P13 |
| F12 | Compartir evento | Desde la ficha de una actividad publicada, revisar y compartir por la hoja nativa solo título, descripción pública, fecha, hora y ubicación. Cancelar sin mutar el evento; excluir IDs privados, credenciales, datos personales, inscripciones y códigos QR. | R5, R6, R8 | P14 |
| F13 | Seguridad automatizada y auditorías de accesibilidad periódicas | Verificar aislamiento, permisos y acceso premium; auditar roles, estados, foco, contraste y texto ampliado. Separar evidencia estática, automatizada y nativa; no declarar TalkBack/VoiceOver aprobados sin ejecución real. | R4–R6, R8 | P07, P11, P15; H05.07 y matriz H06.02 |
| F14 | Periféricos | El titular usa la cámara para leer el QR de la inscripción y tiene una lista manual alternativa. Se propone GPS para sugerir la ubicación del campus. | R7 | P16, P22, P23; evidencia H06.03 |
| F15 | Uso de emuladores y depuración | Reproducir un problema, documentar diagnóstico, corrección y prueba de regresión. Registrar sistema, versión, dispositivo y compilación. | Resultado 1.5, R5–R9 | P17; evidencia H06.03 |
| F16 | API REST autenticada · recomendación docente | Demostrar la sesión, las cuatro operaciones CRUD, la propiedad del evento y la restricción de publicación. Medir una mejora de las consultas. | R8, R9 | P03, P10, P11, P13, P15 |

### Decisiones de producto y pruebas

El equipo añadió aforo obligatorio, lista con oferta temporal, correo y control de asistencia al recorrido de F01. Son decisiones propias para demostrar el uso del sistema. El aviso por correo de una oferta pertenece a este flujo, mientras que las notificaciones push de F02 siguen fuera de evaluación. Las reglas y tiempos se encuentran en el [ciclo de la actividad](07-FLUJO-EVENTOS.md). Estos casos no añaden puntos al total de la rúbrica.

## Entrega formal

- El enunciado admite grupos de hasta tres personas. Confirmar integrantes, fecha límite y nombre oficial del archivo en la plataforma.
- Entregar el proyecto completo mediante ruta Git, opción elegida por el equipo. La otra opción del enunciado es un archivo RAR.
- Adjuntar además un informe de **seis páginas** en Word o PDF, Arial 12, interlineado 1,15, texto justificado y páginas numeradas. Usar el patrón `EX_APELLIDO_NOMBRE` con la extensión correspondiente.
- La portada incluye título, asignatura, logo, docente e integrantes. Se propone contarla dentro de las seis páginas porque el enunciado no indica una excepción.
- El README servirá de guía técnica y de acceso a evidencias. El [guion del informe](05-INFORME.md) reserva espacio para los nueve indicadores.

## Fuentes de evaluación

1. **Examen transversal_código (2).pdf**. Pág. 1, resultados de aprendizaje. Págs. 2 y 3, sistema y tecnologías. Págs. 3 y 4, formato y entrega.
2. **Rúbrica (3) (1).pdf**. Pág. 1, nivel sobresaliente y R1. Pág. 2, R2 a R5. Pág. 3, R6 a R9 y totales. Pág. 4, escala de notas.
3. **Aviso posterior de Boris Marcelo Belmar Muñoz**, compartido por el equipo. Aclara el peso de calendario y las dos exclusiones de tiempo real. Recomienda una API REST autenticada con CRUD. La captura se mantiene fuera del repositorio.
4. **Confirmación del equipo sobre la autorización docente para el examen.** Se admite el stack móvil elegido con la correspondiente justificación y ejemplos.

Las condiciones de aceptación son una traducción operativa de esas fuentes. Los originales se conservan fuera del paquete.
