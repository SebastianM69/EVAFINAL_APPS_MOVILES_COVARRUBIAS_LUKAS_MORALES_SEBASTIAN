# Instrucciones para el agente del examen de Aplicaciones Móviles

**Punto de partida.** La raíz oficial es `D:/EVAFINAL_APPS_MOVILES_LUKAS_COVARRUBIAS_SEBASTIAN_MORALES`. Consultar el [checkpoint H04](docs/04-BITACORA.md#checkpoint-h04) y, como antecedente, el [checkpoint H03](docs/04-BITACORA.md#checkpoint-h03). H03 está cerrado con límites documentados en `main` (`879a42e`); la revisión del equipo fue aprobada y el usuario principal confirmó aceptación funcional al 100% el 24-12-2026. H04 Android está cerrado e integrado en `main` por PR #1, commit `17d7f86`; local `main` coincide con `origin/main` en `17d7f861f862c8d7b44e130af07ce6b3023edd52`. `h04/ci-maestro` permanece respaldada en origin en `69e28ff2`. F01–F07 completados en Android; iOS nativo H04 sigue pendiente. H05.01 permanece parcial en `h05/complementarias`. H05.05 está autorizado exclusivamente para F12/P14 en `h05/complementarias`; P14 tiene 2 suites/34 pruebas automatizadas PASS, TypeScript y ESLint PASS, mientras la hoja/destino nativos siguen pendientes. H05.01 P11 y las validaciones nativas no ejecutadas siguen pendientes; no declararlas aprobadas. No iniciar H05.06 ni H06 sin autorización adicional. Mantener intactas las funcionalidades, almacenamiento y sincronización de H01–H04 y H05.01–H05.04; añadir Compartir de forma aditiva. No reparar Docker, compilar Android/iOS ni ejecutar workflows macOS. El [primer encargo](00-PLAN-DE-IMPLEMENTACION-INICIAL.md) corresponde a H01.

## Al iniciar una tarea

1. Leer la [bitácora](docs/04-BITACORA.md), la [matriz de la rúbrica](docs/01-REQUISITOS-RUBRICA.md), las [decisiones técnicas](docs/02-DECISIONES-ARQUITECTURA.md), las [pruebas](docs/03-PLAN-PRUEBAS.md), el [guion del informe](docs/05-INFORME.md), el [contrato REST](docs/06-CONTRATO-REST.md), el [flujo de actividades](docs/07-FLUJO-EVENTOS.md), el [plan de desarrollo](docs/08-PLAN-DESARROLLO.md) y el [README](README.md).
2. Identificar la tarea pedida por el equipo y los puntos abiertos que realmente la afectan. Una propuesta sigue siendo una propuesta hasta que el equipo la acepte.
3. Comprobar la raíz de trabajo, rama, último commit y cambios previos si hay repositorio. Preservar el trabajo existente. Mantener intacto el proyecto EVA3 y evaluar sus módulos desde la nueva aplicación.
4. Durante la implementación, comprobar el entorno y las versiones compatibles que corresponden a la tarea. Si se necesita información actual, verificarla en las fuentes oficiales. Registrar lo observado y distinguirlo de lo planeado.

## Criterios del proyecto

- El producto gestiona actividades universitarias, talleres y charlas. Solo organizadores habilitados publican. Los estudiantes se inscriben. Probar los permisos en el servicio y en la interfaz. El objetivo académico es aportar evidencia para los nueve máximos de la rúbrica.
- D04 está cerrada. El profesor autorizó TypeScript estricto, React Native y Expo como alternativa a Ionic y Capacitor. Documentar los motivos y ejemplos en el README. Vincular cada ejemplo al código y las pruebas del examen cuando se implemente.
- D09 está cerrada. Toda cuenta nueva empieza como estudiante. Habilitar organizadores directamente en Supabase desde un entorno autorizado. La aplicación móvil queda sin panel administrativo ni selector de privilegios. Probar que la cuenta recién creada carezca de permisos para publicar y que modificarse el perfil no permita obtenerlos.
- D10 a D14 fijan el comportamiento de cupos y asistencia. Todos los eventos tienen aforo y fila por orden de inscripción. Un organizador puede participar en eventos ajenos. La oferta reserva un cupo por una hora como máximo, siempre antes del cierre. La app y el correo avisan. Aceptar es obligatorio para confirmar el cupo ofrecido.
- Inscripciones y retiros terminan 30 minutos antes del inicio. En esa frontera abre el control por QR personal o lista manual y se cierra al finalizar. Los controles se aplican en el servidor. En pruebas usar correo local. La notificación de oferta por correo forma parte de H02 y es independiente de las notificaciones push excluidas.
- Usar Supabase Auth, PostgreSQL y API REST. Definir migraciones, permisos por objeto, políticas por fila y pruebas. Mantener los secretos administrativos fuera del cliente. Firebase y Firestore corresponden al antecedente EVA3.
- Reutilizar solo módulos independientes que beneficien al proyecto y superen pruebas nuevas. Identificar procedencia y cambios. Si introducen acoplamiento a tareas o regresiones, resolver la función directamente en el proyecto nuevo.
- Mantener configuración, identificadores, base, reglas, credenciales y evidencias propias. Evitar rutas, textos de accesibilidad y datos heredados de la app de tareas.
- Conectar cada tarea con un requisito F, un indicador R y una verificación P cuando corresponda. Atender errores, accesibilidad y permisos en la misma funcionalidad.
- Usar datos sintéticos y entornos aislados para las pruebas. Evitar secretos, tokens personales y cuentas reales en el repositorio y los artefactos.
- Aplicar el aviso posterior del docente recogido en la matriz. Priorizar autenticación, CRUD REST de eventos, permisos e inscripción. Probar la eliminación real en un evento de prueba. Distinguirla de la cancelación de una actividad publicada.
- Mantener el guardado local con envío al reconectar y la actualización explícita de la agenda. El aviso excluye de evaluación los datos y notificaciones en tiempo real. Omitir suscripciones persistentes y push remoto del alcance de entrega. Los recordatorios locales son independientes.
- Abordar el calendario después de las funciones centrales. Probar el alcance concreto sin atribuir al calendario del dispositivo una integración directa con Google o Microsoft que no se haya verificado.
- Validar primero un caso pequeño y reproducible. Ante un fallo de automatización, aislar la causa y conservar evidencia antes de ampliar la matriz o repetir toda la ejecución.
- Informar resultados reales, incluso si son parciales. Evitar atribuir a una nueva plataforma el resultado de otra o a este proyecto los resultados de EVA3.
- La publicación del proyecto y el uso de cuentas externas se rigen por las instrucciones del equipo.

## Al cerrar un paso

Actualizar el estado del hito en la bitácora. Registrar el cambio y los archivos afectados, requisitos cubiertos, prueba realizada, resultado, límite y siguiente decisión. Actualizar la bitácora y los enlaces del README cuando haya evidencia. Mantener el informe de seis páginas como entrega separada.

Si la tarea actual es exclusivamente documental, informar las decisiones confirmadas y trabajar solo en los documentos de esa etapa.
