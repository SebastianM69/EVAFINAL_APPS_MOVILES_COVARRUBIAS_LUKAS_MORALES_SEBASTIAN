# 02 · Base tecnológica y reutilización de EVA3

## Decisiones de partida

| Decisión | Estado | Alcance |
|---|---|---|
| D01 · Proyecto independiente | Acordada por el equipo | Crear una aplicación de eventos con identidad, historial Git, base local, configuración remota y pruebas propias. Mantener EVA3 intacta. |
| D02 · Stack de EVA3 | Acordada por el equipo | TypeScript estricto, React Native y Expo como base principal. Conservar las tecnologías y prácticas de EVA3 que resuelvan las necesidades del examen. |
| D03 · Reutilización selectiva | Acordada por el equipo | Evaluar módulos aislados. Reescribir cuando la adaptación complique el proyecto, fuerce dependencias de tareas o introduzca fallos. |
| D04 · Alternativa a Ionic y Capacitor | Autorizada para el examen | El profesor autorizó TypeScript, React Native y Expo, según confirmó el equipo. Justificar la elección con casos concretos en el [README](../README.md). |
| D05 · Producto | Acordada por el equipo | Gestionar actividades universitarias, talleres y charlas. |
| D06 · Publicación e inscripción | Acordada por el equipo | Solo organizadores habilitados publican. Los estudiantes se inscriben en las actividades disponibles. |
| D07 · Alcance de la evaluación | Aviso docente | La integración de calendario tiene peso menor. Se excluyen notificaciones y sincronización de datos en tiempo real. El docente aconseja una API REST con autenticación y CRUD. |
| D08 · Backend | Acordada por el equipo | Supabase Auth, PostgreSQL y API REST mediante PostgREST. Conservar el stack móvil de EVA3 y retirar Firebase de la arquitectura del examen. |
| D09 · Habilitación de organizadores | Aprobada por el equipo | Toda cuenta nueva comienza como estudiante. La habilitación del organizador se realiza directamente en Supabase. Se excluye el panel administrativo de esta versión. |
| D10 · Cupos | Aprobada por el equipo | Aforo limitado obligatorio y lista de espera por orden de inscripción. |
| D11 · Participación del organizador | Aprobada por el equipo | Una sola cuenta permite organizar y participar solo en actividades ajenas. |
| D12 · Oferta de cupo | Aprobada por el equipo | Al primer turno se le ofrece una reserva por una hora como máximo, sin pasar del cierre. Debe aceptar. Aviso en la app y por correo. |
| D13 · Cierre | Aprobada por el equipo | Cerrar inscripciones, retiros y aceptación de ofertas 30 minutos antes del inicio. |
| D14 · Asistencia | Aprobada por el equipo | Desde el cierre de inscripciones hasta el término, el organizador titular escanea el QR del inscrito o lo marca en la lista. |

## Permisos de la aplicación

D06 y D09 a D14 definen los perfiles, su habilitación y la participación. Los detalles de ejecución se especifican en el [ciclo de la actividad](07-FLUJO-EVENTOS.md).

| Acción | Estudiante | Organizador habilitado |
|---|---|---|
| Ver actividades publicadas | Sí | Sí |
| Inscribirse, retirarse o aceptar una oferta antes del cierre | Sí | Solo en actividades ajenas |
| Ver el QR personal de una inscripción confirmada | Sí | Solo en actividades ajenas |
| Controlar asistencia mediante cámara o lista | No | Solo en actividades propias, dentro del horario |
| Crear y publicar una actividad del campus | No | Sí |
| Editar o cancelar una actividad de otro organizador | No | No |
| Editar, cancelar o eliminar una actividad propia según su estado | No | Sí |
| Cambiar el perfil propio a organizador desde la app | No | No |
| Importar un evento de un calendario personal | Solo en la agenda privada | Solo en la agenda privada |

**Regla aprobada.** El registro crea una cuenta de estudiante, sin selector de roles. Una persona autorizada habilita o revoca el permiso de organizar directamente en Supabase. Se propone separar la publicación, el acceso premium y la agenda privada. Al importar un evento personal se conserva su carácter privado.

El [contrato REST propuesto](06-CONTRATO-REST.md) separa permisos de aplicación, datos editables del perfil y acceso premium. El cliente usará la clave publicable y la sesión de cada usuario. La base validará las operaciones. Los borradores enviados sin conexión quedarán pendientes de confirmación hasta recibir respuesta del servicio.

## Base comprobada

Se contrastaron el [cierre de EVA3](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/commit/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561), [package.json](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/package.json), [tsconfig.json](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/tsconfig.json), [app.json](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/app.json), [.nvmrc](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/.nvmrc), el [informe técnico](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/README.md) y la [automatización](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/.github/workflows/u3-mobile-ci.yml). Las versiones siguientes identifican el antecedente y no prescriben instalar las últimas versiones disponibles ni copiar el archivo de dependencias.

| Área | Antecedente de EVA3 | Aplicación propuesta al examen |
|---|---|---|
| Lenguaje y herramientas | TypeScript estricto, Node 24.22.1, npm 11 | Tipar eventos, asistencia y estados. Validar también en ejecución las respuestas de terceros. Elegir un conjunto compatible y fijar el archivo de bloqueo del proyecto nuevo. |
| Cliente móvil | React 19.3.0, React Native 0.88.2, Expo ~58.1.3, Expo Router y compilación de desarrollo | Rutas del nuevo dominio, componentes nativos, estilos con `StyleSheet`, estado local y contexto donde convenga. |
| Persistencia | Expo SQLite con SQLCipher y SecureStore | Base y clave independientes. Validar cifrado en compilación nativa, aislamiento por usuario, reinicios y error al abrir la base. |
| Sesión y datos | Firebase Authentication, Cloud Firestore y emuladores | Sustituir por Supabase Auth, PostgreSQL, su API REST y pruebas de permisos locales. |
| Sincronización | Cola local de cambios, suscripciones y borrado lógico | Conservar la idea de operaciones pendientes. Consultar por REST al recuperar red, abrir o actualizar la agenda. Evitar suscripciones en vivo. |
| Periféricos | Expo Camera y Expo Location | Pedir permisos al usar cada función, liberar recursos y conservar una alternativa manual. |
| Calidad | Jest, React Native Testing Library, Firebase Emulator Suite, GitHub Actions, Maestro y Appium/WebdriverIO | Mantener pruebas móviles y validar las políticas de Supabase con pruebas de base de datos y REST. Empezar con un recorrido reproducible. |

**Distinción relevante.** El cierre de EVA3 documenta validación parcial con Maestro. La presencia de Appium y WebdriverIO en el manifiesto no acredita una ejecución final correcta. Dado que la pauta sugiere Jest y Appium, conviene probar Appium en un recorrido pequeño y decidir con resultados si se añade Maestro. No se trasladan aprobaciones de EVA3.

## Qué se puede aprovechar

La tabla conserva la revisión inicial de EVA3. En H01 se implementaron para este examen los [controles](../src/components/ui.tsx), el [estado de sesión](../src/data/session.ts), las [consultas por foco](../src/hooks/useRequest.ts) y el [acceso a Supabase](../src/data/client.ts). Las evidencias son las del [proyecto nuevo](03-PLAN-PRUEBAS.md), no las de EVA3. Persistencia cifrada, cámara y GPS siguen fuera de H01.

| Origen verificado | Evaluación | Prueba que decide su incorporación |
|---|---|---|
| [ActionButton](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/components/ActionButton.tsx) y [tokens](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/theme/tokens.ts) | Buenos candidatos. Separar los colores de la identidad anterior. Revisar el posible corte del texto en el botón compacto. | Activación única, estado deshabilitado, lector, texto ampliado y contraste en los estados relevantes. |
| [BackButton](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/components/BackButton.tsx) | Adaptación pequeña. La etiqueta accesible dice «Volver a mis tareas». Hacerla específica de la pantalla de destino. | Probar retorno, foco y nombre leído en dos rutas. |
| [Ubicación](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/features/location/ubicacion.ts) | Utilizar la lógica de permiso y límite de espera si se elimina el tipo ligado a tareas. Diferenciar permiso denegado, espera agotada y fallo. | Respuesta válida, espera agotada, revocación y edición manual. Ignorar una respuesta tardía tras salir. |
| [Inicialización de Firebase](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/firebase.ts) | Descartar para este proyecto. La sesión y el acceso a datos serán de Supabase. | Verificar que el proyecto nuevo no necesite Firebase. |
| [CameraCapture](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/features/camera/CameraCapture.tsx) | Referencia para permisos y ciclo de vida. El componente actual toma fotos y guarda archivos. Un lector QR necesitaría otro flujo. | Probar apertura y cierre, lectura única, permiso rechazado y recuperación sin cámara. |
| [Contexto de autenticación](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/features/auth/auth-context.tsx) | Rescatar la idea del estado de sesión y sus pruebas. Implementar la integración con Supabase sin cuentas heredadas. | Registro, acceso, cierre y cambio de cuenta sin datos privados residuales. |
| [Migraciones](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/db/migrations.ts), [sync-service](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/features/sync/sync-service.ts) y [reglas](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/firestore.rules) | Rediseñar el esquema local y las reglas de autorización. Omitir suscripciones de Firestore y migraciones de tareas. | Probar edición ajena, propiedad, reconexión, envío repetido y cancelación. |

Para cada elemento adoptado registrar origen, archivo destino, dependencias, cambio mínimo, prueba ejecutada y resultado. Si la prueba falla por acoplamiento o exige mantener código obsoleto del proyecto anterior, implementar la función de forma independiente. Conservar atribución y autoría del trabajo previo que corresponda.

## Diseño técnico a validar

La agenda leería desde SQLite. Cada edición local guardaría el cambio y su operación pendiente en una sola transacción. La app intentaría enviarla a la API REST al recuperar la conexión y al volver a abrirse. Un reintento conservaría el identificador del cambio. Si el servicio rechaza la publicación, mantener un borrador corregible y explicar el motivo. Al cerrar sesión, aislar tanto los datos como los envíos pendientes de esa cuenta.

Para un evento con hora, almacenar instante y zona horaria. Para uno de día completo, conservar fechas locales. Mantener los vínculos al calendario personal separados de la publicación común. La cancelación del organizador y la eliminación de una copia personal tienen efectos distintos.

### Capacidades que se deben añadir

| Necesidad | Propuesta para validar | Qué debe demostrar la prueba |
|---|---|---|
| Recordatorios | Programación local mediante [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) | Reprogramar cuando la app reciba una fecha distinta y retirar al conocer la cancelación. No prometer actualización mientras permanece desconectada. |
| Calendario, peso bajo | [Expo Calendar](https://docs.expo.dev/versions/latest/sdk/calendar/) para acceder a un calendario autorizado del teléfono | Añadir y actualizar una misma entrada. Importar otra a la agenda privada sin duplicarla. Una integración directa completa con Google Calendar y Outlook queda fuera de esta propuesta acotada. |
| Información y difusión | Elegir proveedores que cubran las ubicaciones y eventos del producto. Evaluar la [hoja de compartir](https://reactnative.dev/docs/share) con un destino social real. | Datos externos útiles, respuestas inválidas controladas, opciones de privacidad y cancelación. |
| Accesibilidad | [API de React Native](https://reactnative.dev/docs/accessibility) y criterios WCAG aplicables con la [guía WCAG2ICT](https://www.w3.org/TR/wcag2ict/) | Recorridos con teclado, TalkBack y VoiceOver. Informar la cobertura exacta de cada auditoría. |

Comprobar disponibilidad de dispositivos y permisos, alcance de las cuentas de prueba y costos antes de integrar otros servicios. H01 acreditó autenticación, las cuatro operaciones sobre eventos y el rechazo de una acción sin permiso. En H02, PostgreSQL resuelve los turnos, Supabase Cron revisa los vencimientos y un [proceso local](../scripts/correo.mjs) entrega los avisos a Mailpit sin mantener bloqueada la actividad. Véanse las [pruebas de reserva y espera](03-PLAN-PRUEBAS.md#h02-reservas-y-espera). No se configuró un proveedor externo. Las pruebas de calendario se programarán después.

### Fuentes para validar la implementación

- [React Native y Expo](https://reactnative.dev/docs/environment-setup) · [TypeScript](https://reactnative.dev/docs/typescript) · [Expo Router](https://docs.expo.dev/router/introduction/) · [Compilaciones de desarrollo](https://docs.expo.dev/develop/development-builds/introduction/).
- [SQLite y SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/) · [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) · [Cámara](https://docs.expo.dev/versions/latest/sdk/camera/) · [Ubicación](https://docs.expo.dev/versions/latest/sdk/location/).
- [Supabase Auth para React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native) · [API REST](https://supabase.com/docs/guides/api) · [Políticas por fila](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Pruebas](https://supabase.com/docs/guides/database/testing).
