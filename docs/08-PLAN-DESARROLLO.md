# 08 · Orden de desarrollo y criterios de cierre

**Estado de hitos.** H01 está publicado en `main`; H02 está publicado hasta `1c54b62`; H03 está cerrado con límites en `main` (`879a42e`). H04 Android está cerrado e integrado en `main` mediante PR #1, commit `17d7f86`; local `main` coincide con `origin/main` en `17d7f861f862c8d7b44e130af07ce6b3023edd52`. `h04/ci-maestro` sigue respaldada en local/origin (`69e28ff2`). F01–F07 cerrados; la validación nativa iOS H04 permanece pendiente. H05.01/P11 sigue parcial; H05.02/P04 y H05.03/P05-P06 tienen pruebas automatizadas; H05.04/F11 tiene cliente y benchmark HTTP real, pero P13 end-to-end y runtime nativo siguen pendientes. H05.05/F12 tiene implementación y P14 automatizado; selector y entrega nativos pendientes. H05.06/F13 tiene 7 suites/59 PASS, TypeScript/ESLint PASS y correcciones estáticas; P07 nativo sigue parcial y P11 pgTAP/REST permanece bloqueado. H05.07/H06 no iniciados. Consultar la [bitácora](04-BITACORA.md#checkpoint-h04), [pruebas](03-PLAN-PRUEBAS.md#h04-persistencia-y-recuperación), [evidencia F01–F04](evidencias/h04/f01-f04-corrections.txt), [hallazgos P1](evidencias/h04/review-p1-followups.txt), [C03](evidencias/h04/c03-sqlcipher.txt) y [runners](evidencias/h04/ci-runners.txt).

| Hito | Qué se podrá hacer al cerrar | Prueba de salida |
|---|---|---|
| H01 · Acceso y eventos | Iniciar sesión, distinguir permisos, gestionar un borrador y publicar o cancelar un taller | El CRUD funciona contra Supabase. Una cuenta de estudiante y un organizador ajeno no pueden modificar el taller. Una edición obsoleta no sobrescribe cambios |
| H02 · Reserva y espera | Consultar cupos, inscribirse, retirarse, gestionar la fila con ofertas de hasta una hora, recibir el aviso en la app y por correo, y acceder a Mi agenda | La prueba de dos solicitudes por el último cupo mantiene el aforo. Un retiro respeta el orden, los reintentos no duplican reservas y el buzón local recibe el aviso. Probar el límite de 30 minutos antes del inicio |
| H03 · Asistencia y periféricos | Ver el QR personal, escanear desde la lista del evento, marcar manualmente y sugerir ubicación por GPS | No se registra asistencia doble ni de otro evento. La lista y la dirección manual funcionan sin los permisos de cámara y ubicación |
| H04 · Persistencia y recuperación | Conservar agenda y ediciones sin red, reiniciar y sincronizar al reconectar | Una edición se publica como máximo una vez. La revocación de permisos y los conflictos se informan sin perder el borrador. El cambio de cuenta aísla datos |
| H05 · Funciones complementarias | H05.01 preferencias/premium, H05.02 recordatorios F03/P04, H05.03 calendario F04/F05/F06, H05.04 API de lugares/recomendaciones F11, H05.05 compartir eventos F12, H05.06 seguridad y accesibilidad F13 | P12: 4 suites/45 PASS y smoke HTTP real; P13 cliente HTTP medido 5→1 requests, 2120→424 B, equivalente. P14: 2 suites/34 PASS. H05.06: 7 suites/59 PASS, TypeScript/ESLint PASS; P07 nativo parcial, P11 pgTAP/REST bloqueado; H05.07 no iniciado |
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

## Estado tras cierre H04

Consultar el [checkpoint H04](04-BITACORA.md#checkpoint-h04), la [evidencia F01–F04](evidencias/h04/f01-f04-corrections.txt) y los [hallazgos P1](evidencias/h04/review-p1-followups.txt). H04 Android está integrado en `main` por PR #1 (`17d7f86`); iOS nativo H04 sigue pendiente. Conservar `h04/ci-maestro` como respaldo. H05.06/F13 fue autorizado y ejecutado en `h05/complementarias` con validación parcial documentada. H05.07/H06 y workflows macOS requieren autorización adicional.

## Trabajo transversal

- **Calidad desde H01.** Probar cada regla junto al cambio. Cubrir estados de carga, error, vacío y reintento. Ejecutar controles de tipos, estilo y pruebas rápidas en cada hito.
- **Accesibilidad.** Revisar etiquetas, foco, contraste y texto aumentado al incorporar cada pantalla. Repetir el recorrido con lector y teclado. Guardar hallazgos y correcciones.
- **Pruebas móviles.** Comenzar por un recorrido reducido y estable. No lanzar repetidamente una matriz completa para resolver una falla aislada. Separar las pruebas físicas de cámara y GPS de la cobertura simulada. Documentar plataforma, versión y compilación.
- **Rendimiento.** Desde H01 conservar una consulta base sobre datos sintéticos reproducibles. Antes de optimizar la agenda, medirla con los mismos datos que se usarán en P13.
- **Evidencias.** Por hito registrar versión del código, entornos, pruebas ejecutadas, resultado, límites y una captura o respuesta saneada. Los comprobantes de un hito anterior no acreditan funciones agregadas después.

## Decisiones que se pueden tomar después de H01

El estilo visual definitivo, el nombre comercial, la fuente de información externa, el detalle del calendario y la función premium pueden definirse antes de sus respectivos hitos. Como propuesta para premium, evaluar un resumen personal de participación por período y categoría, calculado en el servidor sobre la asistencia de la propia cuenta. El acceso premium no modifica el turno, los cupos, el acceso al QR ni los permisos de publicación.

El equipo deberá confirmar la fecha límite en la plataforma y los datos de portada para cerrar la entrega. Estos elementos no impiden desarrollar el recorrido inicial.
