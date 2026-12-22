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
| F12 | Compartir en redes sociales | Desde la ficha, elegir un destino social compatible y revisar el contenido. Probar cancelar y verificar que los datos privados se excluyen. | R5, R6, R8 | P14 |
| F13 | Seguridad automatizada y auditorías de accesibilidad periódicas | Ejecutar pruebas de aislamiento, permisos y acceso premium. Repetir la auditoría de accesibilidad por hito y conservar resultados verificables. | R4–R6, R8 | P07, P11, P15 |
| F14 | Periféricos | El titular usa la cámara para leer el QR de la inscripción y tiene una lista manual alternativa. Se propone GPS para sugerir la ubicación del campus. | R7 | P16, P22, P23 |
| F15 | Uso de emuladores y depuración | Reproducir un problema, documentar diagnóstico, corrección y prueba de regresión. Registrar sistema, versión, dispositivo y compilación. | Resultado 1.5, R5–R9 | P17 |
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
