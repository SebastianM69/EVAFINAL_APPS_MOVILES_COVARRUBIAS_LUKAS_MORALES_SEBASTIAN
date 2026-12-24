# Informe de revisión H03 — 24-12-2026

## Alcance

Revisión estática del flujo de asistencia QR/manual, permisos de cámara, sugerencia GPS, control temporal y RLS de H03. El commit de implementación `879a42e` está publicado en `main`; la revisión del equipo fue aprobada el 24-12-2026. Sin iniciar H04 ni tocar H01.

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
- El usuario confirmó en Android e iOS la toma de asistencia; en Android también confirmó GPS y revocación de permisos con alternativa manual/restauración. No se retuvieron capturas físicas ni valores de ubicación real.

## Límites

- Antes del fix de privacidad, el usuario reportó que la sugerencia física GPS era demasiado precisa; no se guardó ni publicó la dirección. La sugerencia final se limita a ciudad/distrito/región y tiene regresión UI aprobada, pero no repetición física posterior.
- El registro QR de base de datos no identifica plataforma; iOS GPS y revocación se registran como confirmación del usuario.
- La prueba de timeout cubre el reintento y descarte de respuestas tardías mediante mocks; no se repitió una geocodificación física después del cambio.
- El permiso de cámara se probó físicamente antes del fix de reconsulta. La regresión UI verifica permiso cacheado concedido y estado actual revocado; no se repitió la navegación física a Ajustes después del cambio.
- La cuenta organizadora H03 ya estaba actualizada y autenticada antes de esta revisión. La actualización se hizo por SQL antes de la instrucción posterior de usar exclusivamente Auth Admin API; no se hicieron más cambios de Auth.
- Los fixes se limitaron a `CampusLocation.tsx` y `AttendanceControl.tsx`, con pruebas focales. La implementación está publicada en `main` (`879a42e`); la revisión del equipo fue aprobada el 24-12-2026. H04 no se inició ni está autorizado.