# Informe de revisión H03 — 24-12-2026

## Alcance

Revisión estática del flujo de asistencia QR/manual, permisos de cámara, sugerencia GPS, control temporal y RLS de H03. El commit de implementación `879a42e` está publicado en `main`; la revisión del equipo fue aprobada y H03 se cerró con límites el 24-12-2026. H04 no se inició ni está autorizado; H01 no se tocó.

## Hallazgos y resolución

| Severidad | Hallazgo | Resolución |
|---|---|---|
| P2 | La sugerencia GPS podía usar calle y número, aunque la interfaz la describía como aproximada. | `CampusLocation` ahora sugiere solo ciudad/distrito/región; el lugar queda manual y la interfaz aclara que no incluye calle ni número. |
| P2 | Un timeout de GPS invalidaba el resultado, pero mantenía el estado pendiente y el bloqueo de reintento hasta que resolviera la promesa nativa. Una respuesta antigua también podía limpiar el estado de una solicitud posterior. | El timeout libera el bloqueo y el estado de UI; los resultados/timers obsoletos no alteran una nueva solicitud. |
| P2 | Los campos del formulario y los campos de la sugerencia tenían etiquetas de accesibilidad duplicadas. | Los campos de sugerencia ahora exponen nombres accesibles distintos, sin cambiar las etiquetas visuales del formulario. |
| P2 | Tras revocar Cámara en Ajustes, el escáner podía usar el permiso cacheado como concedido. | Antes de abrir cámara, `AttendanceControl` consulta el permiso actual mediante Expo Camera y usa la alternativa de Ajustes/manual si ya fue revocado. |

## Evidencia y verificaciones

- Jest focal: `tests/campus-location.test.tsx`, `tests/attendance-control.test.tsx` y `tests/screens.test.tsx`: **3 suites, 26 pruebas PASS**.
- `npm run typecheck`: **PASS**.
- `npm run lint`: **PASS**.
- H03: consulta de solo lectura confirmó una marca única para la inscripción de prueba: `event_match=1`, `attendance_rows=1`, `qr_rows=1`, `method=qr`.
- El usuario principal confirmó lectura óptica QR y GPS en Android e iOS; asistencia en ambas plataformas y revocación/restauración de Cámara en iOS. No se retuvieron capturas físicas ni valores de ubicación real. La consulta de backend no identifica plataforma.

## Límites

- Antes del fix de privacidad, el usuario reportó que la sugerencia GPS física era demasiado precisa. En la prueba iOS posterior a los fixes, confirmó que ahora muestra solo ciudad/distrito/región; no se guardó ni publicó dirección ni se retuvo captura.
- La fila QR del backend no identifica plataforma; la lectura óptica iOS y GPS Android/iOS se registran como confirmación del usuario principal. En la última prueba de permisos no se escaneó QR.
- En el AVD tras el fix, la geocodificación agotó 30 segundos, la UI habilitó el reintento y comenzó una segunda solicitud sin obtener sugerencia. La carrera de respuesta tardía sigue cubierta por la regresión UI con mocks; no se confirmó un timeout físico en iOS.
- En iOS, el usuario confirmó que la revocación y restauración de Cámara después del fix funcionan; no se escaneó QR durante esa comprobación. En el AVD, tras revocar, no se abrió el preview; se mostró la alternativa de Ajustes/manual y, al restaurar, el preview abrió. El fixture no tenía inscripciones confirmadas, así que no se ejecutó una marca manual.
- La cuenta organizadora H03 ya estaba actualizada y autenticada antes de esta revisión. La actualización se hizo por SQL antes de la instrucción posterior de usar exclusivamente Auth Admin API; no se hicieron más cambios de Auth.
- Los fixes se limitaron a `CampusLocation.tsx` y `AttendanceControl.tsx`, con pruebas focales. H03 queda cerrado con límites documentados; la revisión del equipo y la aceptación funcional 100% del usuario principal están registradas. H04 no se inició ni está autorizado.