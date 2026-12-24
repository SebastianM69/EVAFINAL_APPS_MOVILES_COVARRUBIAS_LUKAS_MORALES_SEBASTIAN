# 08 · Orden de desarrollo y criterios de cierre

**Estado de hitos.** H01 está publicado en `main`; H02 está publicado hasta `1c54b62`; H03 está cerrado con límites en `main` (`879a42e`), con revisión del equipo y aceptación principal 100% aprobadas el 24-12-2026. Consultar la [bitácora](04-BITACORA.md#checkpoint-h03), las [pruebas H03](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos) y el [informe](evidencias/h03/informe-revision-h03-20261224.md). H04 está autorizado y publicado en `h04/ci-maestro` hasta `e15e87c615`; P09/P10 reales pasaron en AVD/REST aislado. Export JS y prebuild/autolinking iOS pasaron, pero no hubo build/runtime nativo. G01 permanece bloqueado por runner hosted y la alternativa `macos-26-intel` es incompatible con el SDK iOS 27 y el runtime nativo Supabase. Véase [evidencia](evidencias/h04/ci-runners.txt). H05/H06 no autorizados.

| Hito | Qué se podrá hacer al cerrar | Prueba de salida |
|---|---|---|
| H01 · Acceso y eventos | Iniciar sesión, distinguir permisos, gestionar un borrador y publicar o cancelar un taller | El CRUD funciona contra Supabase. Una cuenta de estudiante y un organizador ajeno no pueden modificar el taller. Una edición obsoleta no sobrescribe cambios |
| H02 · Reserva y espera | Consultar cupos, inscribirse, retirarse, gestionar la fila con ofertas de hasta una hora, recibir el aviso en la app y por correo, y acceder a Mi agenda | La prueba de dos solicitudes por el último cupo mantiene el aforo. Un retiro respeta el orden, los reintentos no duplican reservas y el buzón local recibe el aviso. Probar el límite de 30 minutos antes del inicio |
| H03 · Asistencia y periféricos | Ver el QR personal, escanear desde la lista del evento, marcar manualmente y sugerir ubicación por GPS | No se registra asistencia doble ni de otro evento. La lista y la dirección manual funcionan sin los permisos de cámara y ubicación |
| H04 · Persistencia y recuperación | Conservar agenda y ediciones sin red, reiniciar y sincronizar al reconectar | Una edición se publica como máximo una vez. La revocación de permisos y los conflictos se informan sin perder el borrador. El cambio de cuenta aísla datos |
| H05 · Funciones complementarias | Preferencias, recordatorio local, calendario, API externa, difusión social y una función premium diferenciada | Se verifican los permisos, los casos con y sin conexión, la procedencia de datos y el acceso concedido o denegado. Documentar alcance real de cada integración |
| H06 · Evaluación | Completar la demostración desde una instalación limpia, repetir pruebas, medir rendimiento y entregar evidencias e informe | Revisar R1 a R9, pruebas y enlaces. Registrar los límites observados en cada plataforma. Exportar el informe formal de seis páginas |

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

## Cómo retomar después de H03

Revisar el [checkpoint H04](04-BITACORA.md#checkpoint-h04), las [pruebas H04](03-PLAN-PRUEBAS.md#h04-persistencia-y-recuperación) y la [evidencia de runners](evidencias/h04/ci-runners.txt), además del [checkpoint H03](04-BITACORA.md#checkpoint-h03). H03 se cerró con aceptación principal 100% y límites documentados en `main` (`879a42e`); reutiliza las inscripciones confirmadas de H02. H04 fue autorizado después; G01 no está aprobado y no se avanza a G02 hasta tener una ruta documentada y autorizada. H05/H06 siguen fuera de alcance.

## Trabajo transversal

- **Calidad desde H01.** Probar cada regla junto al cambio. Cubrir estados de carga, error, vacío y reintento. Ejecutar controles de tipos, estilo y pruebas rápidas en cada hito.
- **Accesibilidad.** Revisar etiquetas, foco, contraste y texto aumentado al incorporar cada pantalla. Repetir el recorrido con lector y teclado. Guardar hallazgos y correcciones.
- **Pruebas móviles.** Comenzar por un recorrido reducido y estable. No lanzar repetidamente una matriz completa para resolver una falla aislada. Separar las pruebas físicas de cámara y GPS de la cobertura simulada. Documentar plataforma, versión y compilación.
- **Rendimiento.** Desde H01 conservar una consulta base sobre datos sintéticos reproducibles. Antes de optimizar la agenda, medirla con los mismos datos que se usarán en P13.
- **Evidencias.** Por hito registrar versión del código, entornos, pruebas ejecutadas, resultado, límites y una captura o respuesta saneada. Los comprobantes de un hito anterior no acreditan funciones agregadas después.

## Decisiones que se pueden tomar después de H01

El estilo visual definitivo, el nombre comercial, la fuente de información externa, el detalle del calendario y la función premium pueden definirse antes de sus respectivos hitos. Como propuesta para premium, evaluar un resumen personal de participación por período y categoría, calculado en el servidor sobre la asistencia de la propia cuenta. El acceso premium no modifica el turno, los cupos, el acceso al QR ni los permisos de publicación.

El equipo deberá confirmar la fecha límite en la plataforma y los datos de portada para cerrar la entrega. Estos elementos no impiden desarrollar el recorrido inicial.
