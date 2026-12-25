# Agenda universitaria

## 01. Presentación académica

- **Asignatura:** Desarrollo de Aplicaciones Móviles
- **Institución:** IP San Sebastián
- **Integrantes:** Lukas Covarrubias · Sebastián Morales
- **Repositorio:** [EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN](https://github.com/SebastianM69/EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN)

Agenda universitaria es una aplicación móvil para publicar actividades del campus, gestionar inscripciones y registrar asistencia. Este README presenta el problema, el diseño técnico, las decisiones tecnológicas, la implementación y la evidencia disponible. Los resultados se distinguen por plataforma y método; las limitaciones siguen explícitas.

## 02. Índice navegable

1. [Presentación académica](#user-content-01-presentación-académica)
2. [Índice navegable](#user-content-02-índice-navegable)
3. [Introducción](#user-content-03-introducción)
4. [Objetivos](#user-content-04-objetivos)
5. [Alcance del proyecto](#user-content-05-alcance-del-proyecto)
6. [Repositorio y organización](#user-content-06-repositorio-y-organización)
7. [Stack tecnológico](#user-content-07-stack-tecnológico)
8. [Comparación y justificación tecnológica](#user-content-08-comparación-y-justificación-tecnológica)
9. [Arquitectura del sistema](#user-content-09-arquitectura-del-sistema)
10. [Patrones de desarrollo](#user-content-10-patrones-de-desarrollo)
11. [Modelo de datos](#user-content-11-modelo-de-datos)
12. [Instalación y configuración](#user-content-12-instalación-y-configuración)
13. [Ejecución del proyecto](#user-content-13-ejecución-del-proyecto)
14. [Funcionalidades implementadas](#user-content-14-funcionalidades-implementadas)
15. [Diseño visual e interacción](#user-content-15-diseño-visual-e-interacción)
16. [Periféricos y capacidades nativas](#user-content-16-periféricos-y-capacidades-nativas)
17. [Persistencia offline y sincronización](#user-content-17-persistencia-offline-y-sincronización)
18. [Servicios web y API REST](#user-content-18-servicios-web-y-api-rest)
19. [Seguridad y privacidad](#user-content-19-seguridad-y-privacidad)
20. [Accesibilidad y usabilidad](#user-content-20-accesibilidad-y-usabilidad)
21. [Pruebas y rendimiento](#user-content-21-pruebas-y-rendimiento)
22. [Cumplimiento de la rúbrica y limitaciones](#user-content-22-cumplimiento-de-la-rúbrica-y-limitaciones)
23. [Conclusiones y referencias](#user-content-23-conclusiones-y-referencias)

## 03. Introducción

La gestión de talleres, charlas y actividades universitarias suele repartir información entre avisos, formularios y calendarios personales. A una persona le puede resultar difícil encontrar una actividad vigente, saber si alcanzó un cupo o recibir un cambio de sala. Para quien organiza, controlar inscripciones, retiros y asistencia exige mantener estados coherentes y restringir quién puede modificarlos.

Agenda universitaria concentra esos recorridos en una aplicación móvil. Una cuenta comienza como estudiante. Los organizadores habilitados publican actividades; las demás personas consultan el catálogo, se inscriben y revisan su agenda. El backend controla permisos, cupos y horarios. SQLite/SQLCipher conserva una copia local de la agenda y de las ediciones pendientes para recuperarlas al volver la conexión.

La aplicación no promete propagación en tiempo real entre dispositivos ni notificaciones push: ambas funciones se excluyeron de la evaluación por aclaración docente. La sincronización offline se realiza mediante operaciones REST cuando la app vuelve a estar activa, detecta conexión o la persona solicita actualizar.

## 04. Objetivos

### Objetivo general

Diseñar e implementar una aplicación móvil que permita descubrir actividades universitarias, administrar su publicación y gestionar participación y asistencia con controles de acceso verificables.

### Objetivos específicos

- Implementar autenticación y separar las capacidades de estudiantes y organizadores habilitados.
- Crear, consultar, modificar, publicar, cancelar y eliminar borradores de actividades mediante Supabase REST y PostgreSQL.
- Aplicar cupos limitados, inscripción única por evento y una lista de espera con ofertas temporales.
- Registrar asistencia del organizador mediante QR o selección manual de una inscripción confirmada.
- Conservar localmente agenda, sesión y operaciones de edición cifradas, mostrando pendientes y conflictos sin declarar publicado un cambio aún no confirmado por el servidor.
- Incorporar recordatorios locales, calendario del dispositivo, consulta geográfica por sede y compartir información pública, diferenciando su implementación de la validación nativa disponible.

## 05. Alcance del proyecto

### Perfiles

| Perfil | Capacidades implementadas |
|---|---|
| Estudiante | Explorar y filtrar actividades, inscribirse, entrar a una lista de espera con consentimiento, responder una oferta, retirarse antes del cierre, consultar su QR y su agenda. |
| Organizador habilitado | Gestionar sus borradores y actividades, revisar inscripciones, consultar la lista de asistencia y registrar presencia por QR o manualmente. También puede participar en actividades ajenas. |
| Cuenta sin habilitación | Comienza como estudiante. La aplicación no tiene selector de rol ni panel administrativo; la habilitación de organizador o acceso premium se controla en Supabase. |

### Reglas principales

- Una actividad publicada tiene aforo limitado. PostgreSQL serializa cambios de cupo e inscripciones; una restricción evita dos inscripciones para la misma persona y actividad.
- Una vacante puede ofrecerse al primer turno de la fila. La oferta vence en una hora como máximo o al cierre, lo que ocurra primero. Leer el correo no confirma el cupo: se requiere una respuesta autenticada desde la app.
- Inscripciones, retiros y respuestas a ofertas cierran 30 minutos antes del inicio. El control de asistencia se abre en esa frontera y termina al finalizar la actividad.
- La persona organizadora puede cancelar una publicación con motivo. Se conserva el historial y no se permiten nuevas inscripciones ni marcas de asistencia.

### Incluido, excluido y pendiente

| Estado | Alcance |
|---|---|
| Implementado con evidencia de servicio y/o Android | Auth, CRUD de eventos, autorización/RLS, reservas, fila/ofertas, correo local Mailpit, asistencia QR/manual y actualización offline con resolución de conflictos. El detalle por hito está en [docs/evidencias](docs/evidencias/). |
| Implementado con pruebas automatizadas; runtime nativo pendiente | Recordatorios locales, operaciones de calendario, importación privada y hoja de compartir. Jest usa dobles para los módulos nativos; no demuestra diálogos, entrega ni selector del sistema. |
| Fuente externa acotada | Open-Meteo Geocoding busca una sede cuando la persona lo solicita. Las recomendaciones de eventos similares se calculan con el catálogo interno. No es un buscador de salas o puntos de interés. |
| Excluido por aclaración docente | **F02:** push/notificaciones remotas en tiempo real. **F09:** sincronización de datos entre dispositivos en tiempo real. No se contabilizan como requisitos incumplidos. |
| Fuera de la app | Panel administrativo para habilitar organizadores, pagos, suscripciones y backend de producción. |
| Validación pendiente | P08 no tuvo estudio formal con participantes; P11 REST de H05 sigue pendiente; P13 no mide la interfaz móvil end-to-end; faltan recorridos completos TalkBack/VoiceOver y runtime nativo H05/iOS H04. |

F02 no elimina el correo local de la oferta ni F03, que es un recordatorio local independiente. La diferencia se detalla en [requisitos y rúbrica](docs/01-REQUISITOS-RUBRICA.md).

## 06. Repositorio y organización

El [repositorio Git](https://github.com/SebastianM69/EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN) contiene la app, migraciones, pruebas y documentación. El trabajo se organizó en hitos incrementales: cada grupo de cambios se asoció a requisitos funcionales, casos de prueba, revisión y evidencia; las integraciones aprobadas se conservaron en `main`. Este resumen explica el método sin reproducir el historial de commits.

```text
.
├── src/
│   ├── app/                 # Rutas Expo Router y pantallas
│   ├── components/          # Formularios, tarjetas y controles reutilizables
│   ├── data/                # Cliente REST, repositorios, SQLite y sincronización
│   ├── events/              # Modelo y reglas del dominio
│   └── hooks/               # Consultas, envío y reloj de interfaz
├── supabase/
│   ├── migrations/          # Esquema, RLS, RPC y restricciones PostgreSQL
│   └── tests/database/      # Pruebas SQL con pgTAP
├── scripts/                 # REST, reservas, asistencia, correo y configuración local
├── tests/                   # Jest y React Native Testing Library
├── assets/                  # Marca, tipografía e iconos de interfaz
└── docs/
    ├── 01–08                 # Requisitos, decisiones, pruebas, contrato y flujo
    └── evidencias/h01–h06/  # Capturas y resultados saneados por hito
```

La documentación complementaria incluye [decisiones de arquitectura](docs/02-DECISIONES-ARQUITECTURA.md), [plan de pruebas](docs/03-PLAN-PRUEBAS.md), [bitácora](docs/04-BITACORA.md), [contrato REST](docs/06-CONTRATO-REST.md), [flujo de eventos](docs/07-FLUJO-EVENTOS.md) y [plan de desarrollo](docs/08-PLAN-DESARROLLO.md).

## 07. Stack tecnológico

Las versiones de cliente provienen de `package.json` y `package-lock.json`; las de servicios locales, de la configuración y evidencia de ejecución H01–H06. `~` y `^` representan rangos declarados, no versiones mayores verificadas en todos los entornos.

| Capa | Tecnología y versión registrada | Responsabilidad en el proyecto |
|---|---|---|
| Runtime JS | Node.js `>=22.13.0`; H01–H05 registraron Node `24.19.0` | Ejecutar Expo, scripts locales y herramientas de desarrollo. |
| Lenguaje | TypeScript `~6.0.3` | Tipos para rutas, modelos, servicios y respuestas; comprobación `tsc --noEmit`. |
| Interfaz móvil | React `19.3.0`, React Native `0.88.2`, Expo `~58.1.4` | Componentes React y vistas nativas Android/iOS; los módulos Expo agregan capacidades del dispositivo. |
| Navegación | Expo Router `~58.1.1` | Rutas bajo `src/app`, grupos protegidos por estado de sesión y enlaces a detalle/asistencia. |
| Validación de datos | Zod `4.6.7`; Temporal Polyfill `0.5.1` | Validar respuestas HTTP y datos del formulario; manejar fechas y zona horaria en reglas del dominio. |
| Backend cliente | `@supabase/supabase-js 2.121.0` | Auth, consultas PostgREST y llamadas RPC con sesión del usuario. |
| Backend local | Supabase CLI `3.7.0`; PostgreSQL major `17` (stack local observado `17.12`); PostgREST `16.8` en H02 | Migraciones, Auth, REST, RLS, RPC, Cron y correo de prueba. No se acredita despliegue de producción. |
| Base local | `expo-sqlite ~58.0.20` con `useSQLCipher: true`; `expo-secure-store ~58.0.4` | Cache/outbox y persistencia de sesión dentro de SQLite cifrado; SecureStore custodia la clave. |
| Periféricos | Camera `~58.0.15`; Location `~58.0.24`; Calendar `~58.0.8`; Notifications `~58.1.12`; Network `~58.0.6` | QR, sugerencia GPS en primer plano, calendarios del dispositivo, avisos locales y detección de conectividad. El plugin desactiva push remoto. |
| Herramientas locales | Docker Desktop `29.10.1` observado en H02/H06; npm lockfile v3 | Ejecutar la pila Supabase local y fijar las resoluciones npm. |
| Automatización de desarrollo | Jest `^30.5.2` (lock `30.5.2`), `jest-expo ~58.0.17`, React Native Testing Library `14.1.1`, ESLint `^9.39.5` | Pruebas de lógica/interfaz con dobles, lint y comprobación de tipos. |
| Pruebas de servicios/UI | pgTAP `1.3.3`; Maestro CLI `2.13.0` observado en H04 | Aserciones SQL/RLS y flujos Android reales. Son herramientas locales, no dependencias de producción del cliente. |

`expo-sqlite` está en dependencias de la app; SQLCipher se activa mediante su plugin de configuración, no mediante una dependencia SQLCipher adicional. La compilación que se instala debe incorporar el código nativo correcto. Expo Go no valida el almacenamiento cifrado de esta aplicación.

## 08. Comparación y justificación tecnológica

React, Angular y Vue son alternativas de desarrollo de interfaces web. React Native e Ionic con Capacitor son estrategias móviles diferentes. No se comparan tiempos ni consumo porque el proyecto no implementó el mismo flujo en todas esas plataformas ni ejecutó benchmarks equivalentes.

### React, Angular y Vue: una misma pantalla web de inscripción

| Criterio | React (con React DOM en web) | Angular | Vue |
|---|---|---|---|
| Modelo de interfaz | Biblioteca de componentes; JSX, propiedades y estado; el proyecto web decide su router y demás herramientas. | Framework web con componentes, plantillas, inyección de dependencias, router y formularios integrados. | Framework progresivo con componentes, plantillas y reactividad; Vue Router y Pinia son bibliotecas oficiales separadas. |
| Actualización de la pantalla | El componente calcula la vista a partir del estado y responde a eventos. | La plantilla refleja estado y señales; los eventos llaman métodos o servicios. | La plantilla refleja valores reactivos; eventos modifican el estado/composable. |
| Integración nativa | React en navegador no genera vistas nativas; requiere una estrategia móvil adicional. | Angular web tampoco genera por sí solo vistas nativas móviles. | Vue web tampoco genera por sí solo vistas nativas móviles. |
| Mantenibilidad y pruebas | Flexible, con más decisiones sobre arquitectura y dependencias web. | Convenciones y servicios integrados reducen decisiones, a cambio de adoptar su estructura completa. | Admite incorporación incremental; el equipo decide el ecosistema y la organización. |
| Adecuación al examen | El equipo domina componentes React, pero React web no equivale a React Native. | Alternativa sólida para una app web; requeriría trasladar las pantallas y patrones. | Alternativa sólida para una app web; requeriría reimplementar las vistas actuales. |

### React Native con Expo e Ionic React con Capacitor

| Criterio | React Native con Expo | Ionic React con Capacitor |
|---|---|---|
| Renderizado | React Native compone componentes respaldados por vistas nativas de Android/iOS. No utiliza HTML/CSS para las vistas de la app. | Ionic React construye la interfaz con componentes web. Capacitor provee el runtime/contenedor nativo y una API de plugins para capacidades del dispositivo. |
| Cámara, ubicación y calendario | Módulos Expo usados por este proyecto; los cambios de configuración nativa requieren compilar un binario propio. | APIs web y plugins Capacitor/Ionic disponibles; cada plugin requiere comprobar permisos, plataforma, versión y flujo real. |
| Accesibilidad | La interfaz usa semántica y controles de React Native; la conducta efectiva se verifica con TalkBack/VoiceOver. | HTML y componentes web tienen semántica propia; foco, lector y puente con plugins también se deben probar en dispositivos. Ningún framework certifica por sí solo la aplicación. |
| Pruebas | Jest/React Native Testing Library para UI con dobles y Maestro para recorridos en dispositivo. | Se pueden usar pruebas de componentes web y pruebas de integración nativa para el contenedor/plugins. No se ejecutó esa alternativa en este proyecto. |
| Mantenibilidad | Continuidad con la base móvil previa del equipo y módulos Expo; costo: mantener builds nativos cuando cambian módulos/configuración. | React y herramientas web son reutilizables en un proyecto web; costo: adaptar vistas existentes y validar la capa WebView/plugins en Android e iOS. |
| Adecuación al proyecto | Elegido con autorización docente para React Native, TypeScript y Expo. Reutiliza prácticas móviles existentes; SQLCipher exige binario nativo. | Alternativa autorizada a considerar por la pauta, pero no seleccionada. No hay benchmark ni prototipo paralelo que pruebe que sea más rápido o lento. |

La decisión no afirma superioridad universal. Se priorizó el stack móvil que el equipo ya manejaba y la integración con Expo Camera, Location, Calendar, Notifications y SQLite. El costo técnico comprobable es compilar el binario nativo para SQLCipher y probar por separado cada plataforma. Las comparaciones se basan en las arquitecturas descritas por la documentación oficial enlazada en la sección 23, no en resultados de ejecución fabricados.

## 09. Arquitectura del sistema

La app separa navegación y presentación (`src/app`, `src/components`), reglas de dominio (`src/events`) y acceso a datos (`src/data`). Expo Router protege las rutas según la sesión. Los componentes notifican acciones; los servicios validan la respuesta REST con Zod y actualizan cache/outbox. PostgreSQL conserva la fuente autoritativa para perfiles, permisos, eventos, reservas y asistencias.

```mermaid
flowchart LR
    U[Persona usuaria] --> R[Expo Router y sesión]
    R --> V[Pantallas src/app]
    V --> C[Componentes reutilizables]
    V --> H[Hooks de consulta y envío]
    H --> D[Servicios src/data y modelo de dominio]
    D <--> L[SQLite con SQLCipher<br/>cache, sesión y outbox por UID]
    D -->|Sesión y bearer del usuario| API[Supabase Data API / PostgREST]
    API --> DB[(PostgreSQL<br/>RLS, restricciones y RPC)]
    V -->|Acción manual de búsqueda| GEO[Open-Meteo Geocoding]
    C --> NAT[Expo Camera, Location,<br/>Calendar y Notifications locales]
```

### Recorrido: publicar un evento

1. El organizador completa `EventForm`. `src/events/model.ts` valida campos, aforo, orden temporal y zona `America/Santiago`.
2. `saveLocalEvent` guarda la edición en SQLite y el outbox en una transacción. Cada operación conserva un UUID y la versión base.
3. En línea, `clientForUser` comprueba que la sesión activa corresponda al UID de la operación y fija su bearer para la llamada. Un borrador se crea en `/rest/v1/eventos`; la publicación o edición se envía mediante `PATCH` con la versión esperada.
4. Las políticas y triggers PostgreSQL verifican identidad, permiso, propietario, estado, fechas y versión. La app valida la representación recibida y la actualización de versión antes de declarar confirmación.
5. El servicio actualiza la copia local y notifica cambios. La pantalla reconsulta y presenta el estado confirmado. Si no hay respuesta de red, muestra el borrador local como pendiente; no lo presenta como publicación confirmada.

```mermaid
sequenceDiagram
    actor O as Organizador habilitado
    participant F as EventForm
    participant M as Modelo y validación
    participant E as Servicio de eventos
    participant S as SQLite/SQLCipher
    participant A as Supabase Auth
    participant P as PostgREST
    participant DB as PostgreSQL
    O->>F: Completa y confirma
    F->>M: validate(datos, publicar, ahora)
    M-->>F: Campos válidos o errores
    F->>E: saveLocalEvent(uid, id, campos, estado)
    E->>S: Transacción: cache local + operación outbox
    alt Con conexión
        E->>A: Verificar sesión del mismo UID
        E->>P: POST borrador / PATCH versión esperada
        P->>DB: RLS, trigger, constraints
        DB-->>P: Representación y versión nueva
        P-->>E: Respuesta HTTP
        E->>E: Validar Zod, ID, versión y estado
        E->>S: Confirmar cache y retirar operación enviada
        E-->>F: Estado confirmado
    else Sin conexión
        S-->>F: Estado pendiente de envío
    end
    F-->>O: Mostrar resultado, error o conflicto
```

Las funciones específicas de reserva, oferta y asistencia se ejecutan como RPC transaccionales del Data API. El flujo detallado de cupos está en [docs/06-CONTRATO-REST.md](docs/06-CONTRATO-REST.md) y [docs/07-FLUJO-EVENTOS.md](docs/07-FLUJO-EVENTOS.md).

## 10. Patrones de desarrollo

### Composición y flujo unidireccional

`ActivityCard` recibe un evento y `onPress` como propiedades, calcula etiquetas de presentación y emite la interacción al componente que la contiene. La tarjeta no realiza por sí misma una petición ni decide permisos; el padre navega al detalle. El formulario controla sus campos y envía la operación mediante el servicio de datos.

```tsx
const syncNote = item.syncStatus === 'pending' ? 'Pendiente de envío'
  : item.syncStatus === 'conflict' ? 'Conflicto · edición conservada' : undefined;
```

Este fragmento real de [`ActivityCard.tsx`](src/components/ActivityCard.tsx) transforma el estado recibido en una explicación visible. No sustituye una confirmación del servidor.

### Hooks propios y protección de interacción

[`useQuery`](src/hooks/useRequest.ts) carga cuando la ruta está enfocada, permite reintentar y descarta resultados tardíos de una pantalla o cuenta anterior. `useSubmit` centraliza estados pendientes/errores y evita dos envíos simultáneos:

```ts
if (active.current) return;
active.current = true;
setPending(true);
```

La vista recibe datos y estados del hook; la capa `src/data` realiza Auth/REST/SQLite. Los hooks son lógica React de consulta/interacción, no reglas de PostgreSQL.

### Persistencia como decisión de la aplicación

`src/data/offline-store.ts` reúne operaciones sobre SQLite. `src/data/event-sync.ts` procesa el outbox, reutiliza identificadores idempotentes, detecta rechazos y conserva conflictos. No se atribuye la cola al framework React ni se afirma sincronización en tiempo real.

## 11. Modelo de datos

El esquema se define en las cuatro migraciones de [`supabase/migrations`](supabase/migrations/). `auth.users` pertenece a Supabase Auth; el resto se organiza en esquemas público y privado.

```mermaid
erDiagram
    AUTH_USERS ||--|| PERFILES : crea
    AUTH_USERS ||--|| PERMISOS : recibe
    PERFILES ||--o{ EVENTOS : organiza
    PERFILES ||--o{ INSCRIPCIONES : participa
    EVENTOS ||--o{ INSCRIPCIONES : recibe
    INSCRIPCIONES ||--o{ OFERTAS : historial
    OFERTAS ||--o| AVISOS : genera
    INSCRIPCIONES ||--o{ CREDENCIALES : emite
    INSCRIPCIONES ||--o| ASISTENCIAS : registra
    PERFILES ||--o{ ASISTENCIAS : marca
    PERFILES ||--o{ OPERACIONES : solicita
    EVENTOS ||--o{ OPERACIONES : identifica
```

| Entidad | Esquema y datos relevantes | Restricciones/uso |
|---|---|---|
| `auth.users` | Supabase Auth: identidad y sesión | Al alta se crean perfil y permisos; metadatos de registro no conceden roles. |
| `perfiles` | Público: nombre y preferencias JSONB | RLS permite leer/editar el perfil propio; las preferencias no modifican privilegios. |
| `permisos` | Público: `organizador`, `premium` | Se consulta desde el cliente; su escritura no está concedida a usuarios autenticados. |
| `eventos` | Público: titular, contenido, inicio/fin, zona, sede/lugar, aforo, estado y versión | Estados `borrador`, `publicado`, `cancelado`; aforo positivo; zona fija `America/Santiago`; publicar exige ficha completa y horario válido. El titular no se cambia desde el formulario. |
| `inscripciones` | Público: evento, estudiante, estado, turno y tiempos | Una fila por `(evento_id, estudiante_id)`; estados controlados por operaciones del servidor; la app solo lee sus propias filas. |
| `private.ofertas` / `private.avisos` | Oferta con emisión, vencimiento y estado; aviso de correo asociado | Acceso privado no expuesto por REST. Un índice parcial permite una oferta pendiente por inscripción. |
| `private.operaciones` | Actor, UUID idempotente, evento, acción, oferta y resultado | Reintentar la misma acción no duplica el efecto; reutilizar el UUID para otra acción se rechaza. |
| `private.credenciales_asistencia` | Token opaco AGU1 por inscripción y fecha de revocación | No se expone por REST; una inscripción puede tener historial, pero como máximo una credencial activa. |
| `asistencias` | Público con RLS: inscripción, titular que marcó, nombre registrado, hora y método | `inscripcion_id` es clave primaria: una sola marca QR/manual por inscripción. El primer método/instante se conserva. |
| `resumen_premium` | RPC, no tabla | Devuelve asistencia propia agrupada por mes/categoría; exige permiso premium y período admitido. |

Las políticas RLS aplican junto con privilegios SQL. Las tablas `private` se revocan a los roles cliente; las funciones públicas controlan operaciones que necesitan atomicidad. Los tests SQL están en [`supabase/tests/database`](supabase/tests/database/).

La persistencia del dispositivo no es parte del ER del servidor: SQLite crea `auth_storage`, `account_cache`, `event_cache` y `event_outbox`; sus claves de cuenta y evento incluyen el UID. Véase [persistencia offline](#user-content-17-persistencia-offline-y-sincronización).

## 12. Instalación y configuración

### Requisitos previos

- Node.js `22.13.0` o posterior y npm; el repositorio fija resoluciones en `package-lock.json` (lockfile v3).
- Docker Desktop u otro runtime compatible con Docker API para Supabase local.
- Para ejecutar en Android: Android Studio/SDK, `adb`, JDK y herramientas nativas compatibles con Expo SDK 58. La compilación comprobada de H04 usó JDK 21, Android Build Tools 37, NDK `27.1.12297006` y CMake `3.22.1` en un AVD x86_64.
- Para ejecutar/compilar iOS nativo: macOS y Xcode. Windows no genera un runtime iOS local.

### Clonar e instalar

```bash
git clone https://github.com/SebastianM69/EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN.git
cd EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN
npm ci
```

`npm ci` utiliza el lockfile y no actualiza rangos. No instales dependencias con `npm install` durante una verificación reproducible.

### Iniciar el backend local

Con Docker Desktop en ejecución y en un entorno local dedicado:

```bash
docker network inspect agenda-h01-local >/dev/null 2>&1 || \
  docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 agenda-h01-local
npm run db:start
npx supabase migration up --network-id agenda-h01-local
npm run config:local
```

Las migraciones residen en `supabase/migrations/`. La configuración fija API en `54321`, PostgreSQL en `54322`, SMTP/Mailpit local en `54324`, `db.major_version: 17`, `db.seed.enabled: false` y Realtime, Storage, Studio y Edge Runtime deshabilitados. Por ello no aparecen datos automáticamente.

**Advertencia de red:** en el diagnóstico aislado H06.01, Supabase CLI `3.7.0` con Docker publicó puertos en `0.0.0.0`/`[::]`. Crear la red con `host_binding_ipv4=127.0.0.1` no bastó para demostrar un bind loopback. Ejecuta este stack solo en un host/red de confianza y aplica el control de acceso de red correspondiente; no lo expongas a Internet ni uses información real. El problema de bind permanece documentado; este README no afirma que esté corregido.

`npm run config:local` lee el estado del CLI en memoria, valida que la URL sea `http://127.0.0.1:54321` y extrae solo la clave publicable. Crea `.env.local` con permisos restrictivos y no la sobrescribe. No copia claves administrativas ni las imprime. El archivo [.env.example](.env.example) contiene nombres de variables, no una configuración válida ni credenciales.

Supabase CLI muestra claves locales en el terminal al arrancar. No pegues ni guardes esa salida en evidencias. No publiques `.env.local`, credenciales de Auth, JWT ni archivos del volumen local.

### Cuentas locales de prueba

La configuración no carga datos semilla. `npm run demo` crea/verifica cuentas de prueba y sus roles solo en Supabase local. Requiere `AGENDA_DEMO_PASSWORD` de al menos ocho caracteres; el script la retira del entorno hijo y no restablece contraseñas de cuentas existentes. Usa una contraseña temporal, no la escribas en el historial del shell ni la guardes en el repositorio.

En Bash, solicitarla de forma interactiva:

```bash
read -s -p 'Contraseña local de demostración: ' AGENDA_DEMO_PASSWORD
printf '\n'
export AGENDA_DEMO_PASSWORD
npm run demo
unset AGENDA_DEMO_PASSWORD
```

El correo de ofertas y recuperación usa Mailpit local. `npm run correo` procesa la cola local; no está configurado para enviar a cuentas externas. No ejecutes `supabase db reset`, elimines volúmenes o reutilices una base de H01 para preparar una demostración.

## 13. Ejecución del proyecto

| Modalidad | Cómo iniciar | Qué demuestra y qué no |
|---|---|---|
| Metro/Expo | `npm start -- --port 8081 --max-workers 1` | Inicia JavaScript con el script `expo start --localhost`. No compila ni empaqueta una APK. |
| Emulador Android | Arranca el backend local, enlaza puertos y ejecuta `npm run android` o el comando Metro anterior. | H01–H04 tienen evidencia Android/AVD. Los resultados H05 nativos no se validaron. |
| Android físico | Instala una compilación nativa compatible, conecta al backend de desarrollo con configuración local segura. | H03 tiene confirmaciones físicas acotadas de QR/GPS/permisos. No acredita todo el recorrido H05/H04 offline en un teléfono. |
| iOS | Requiere macOS, Xcode, CocoaPods cuando corresponda y una compilación iOS. | H04 produjo bundle JS y un prebuild/autolinking temporal; no hubo `pod install`, Xcode, simulador ni runtime iOS. No se afirma validación nativa iOS. |
| Expo Go | Puede servir para observar UI/funciones compatibles. | No incluye el SQLCipher configurado por esta app. `offline-store.ts` comprueba `PRAGMA cipher_version` y detiene el almacenamiento si falta; Expo Go no valida P09/P10. |

### Compilación Android con SQLCipher

El plugin en `app.json` usa `expo-sqlite` con `useSQLCipher: true`. Se requiere regenerar/compilar código nativo; `npm run build` **no** genera un APK. La compilación H04 se hizo en Windows en una copia nativa temporal de ruta corta, para AVD x86_64. El APK de Release H04 incorporó SQLCipher; P09/P10 Android se verificaron con esa versión anterior a H05. Las dependencias Calendar/Notifications H05 no tienen validación nativa acreditada.

Flujo general para una compilación local con SDK/JDK compatibles:

```bash
npx expo prebuild --platform android --no-install
cd android
./gradlew.bat :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

En Windows se debe usar una ruta de compilación corta; el CMake de React Native puede alcanzar el límite de longitud de ruta de Ninja. La compilación H04 mitigó el caso x86_64 con `-Pexpo.android.cmakeObjectPathMax=240` y Gradle limitado a dos workers. El procedimiento validado completo, APK/checksum y el límite de pruebas están en [evidencia G03/G04](docs/evidencias/h04/g03-g04-apk-autonoma.txt) y [C03 SQLCipher](docs/evidencias/h04/c03-sqlcipher.txt). La exportación JS `npm run build` no reemplaza esta compilación nativa.

El proyecto no declara `expo-dev-client` ni utiliza EAS Build. No afirmamos una compilación iOS local ni una compilación cloud. Tras cambiar un módulo nativo o `app.json`, el binario debe volver a generarse; actualizar solo JavaScript en Metro no modifica el código nativo instalado.

## 14. Funcionalidades implementadas

| Recorrido | Implementación | Evidencia y límite |
|---|---|---|
| Autenticación y perfiles | Alta como estudiante, sesión Supabase Auth, perfil y cierre de sesión; el rol de organizador se administra fuera de la app. | REST H01 y UI Jest previa; P11 H05 premium/REST sigue parcial. |
| Gestión de eventos | Borrador, validación, revisión antes de publicar, edición con versión, cancelación con motivo y eliminación de borradores. | H01 Android/REST (`docs/evidencias/h01/`); actualizaciones directas están restringidas por RLS/propietario. |
| Inscripción y cupos | Inscripción única, consentimiento para entrar a fila, disponibilidad, retiro y actualización manual de agenda. | H02 REST/Android y pgTAP; no se representa como sincronización instantánea entre dispositivos. |
| Lista de espera | Turno serializado, oferta temporal para primer turno, aceptar/rechazar en la app y correo local. | H02 REST, pgTAP y Mailpit. El correo informa; no reserva por sí mismo la aceptación. |
| Asistencia | QR opaco para inscripción confirmada, lista del titular y alternativa manual; una marca por inscripción. | H03 pgTAP 81/81 y REST; confirmación física de usuario para QR en Android/iOS, sin plataforma grabada en la fila. |
| Geolocalización | Solicitud de ubicación en primer plano y sugerencia editable de localidad; no requiere GPS para introducir sede/lugar. | AVD mostró timeout de 30 s; iOS confirmó localidad aproximada tras el ajuste. El proveedor de `reverseGeocodeAsync` no quedó verificado. |
| Persistencia offline | Agenda/cache/outbox local por UID, UUID idempotente y conflictos visibles. | P09/P10 Android real H04. iOS nativo pendiente. |
| Preferencias y premium | Preferencias de categorías/recordatorios; resumen de asistencias protegido por `permisos.premium`. | UI automatizada; pgTAP focal P11 H06.01 exit 0 sin conteo exacto; REST P11 pendiente. No incluye pagos. |
| Recordatorios | Avisos locales programados desde preferencias y actividades con inscripción confirmada; contenido genérico. | P04: Jest 42/42 focal previo; entrega/permisos nativos no probados. Push remoto está desactivado. |
| Calendario | Añadir/actualizar evento publicado en calendario elegido e importar una entrada personal a agenda local por UID. | P05/P06: Jest 38/38 focal previo con dobles; calendario/permisos nativos pendientes. |
| API externa y sugerencias | Consulta manual de Open-Meteo Geocoding usando solo la sede pública; sugerencias similares salen del catálogo interno por tipo/lugar. | P12 HTTP 200 real y Jest; no es búsqueda detallada de recintos. P13 mide el cliente Node, no UI móvil. |
| Compartir | Vista previa local y lista permitida de título, descripción pública, fecha y lugar antes de `Share.share`. | P14 Jest 34/34 con `Share` mockeado; hoja, destino y entrega nativos pendientes. |

## 15. Diseño visual e interacción

La interfaz utiliza componentes React Native y `StyleSheet`; los colores, tipografía y controles comunes están en [`src/components/ui.tsx`](src/components/ui.tsx). Las pantallas principales separan Explorar, Mi agenda, Mis eventos, ficha, perfil y asistencia. Los estados de borrador, oferta, pendiente de envío, conflicto y cancelación se explican con texto además de color.

Las siguientes capturas pertenecen a hitos anteriores y a Android. Se presentan como ejemplos de jerarquía e interacción, **no** como validación visual de la versión final H05 ni de iOS.

<p align="center">
  <img src="docs/evidencias/h01/interfaz/revision-editor.png" width="190" alt="Resumen antes de confirmar la publicación de un evento">
  <img src="docs/evidencias/h02/interfaz/explorar.png" width="190" alt="Catálogo Android de actividades">
  <img src="docs/evidencias/h02/interfaz/mi-agenda.png" width="190" alt="Mi agenda con una oferta temporal">
  <img src="docs/evidencias/h02/interfaz/oferta.png" width="190" alt="Oferta con plazo y acciones aceptar o rechazar">
</p>

La revisión previa muestra título, horario, sede y aforo antes de enviar. En la oferta, el tiempo límite y las acciones aparecen dentro de la misma tarjeta. H01/H02 registraron navegación con teclado y texto al 135 % en Android; las capturas individuales y contexto están en [evidencias H01](docs/evidencias/h01/) y [H02](docs/evidencias/h02/).

<p align="center">
  <img src="docs/evidencias/h03/camara-denegada-lista-manual.png" width="210" alt="Control de asistencia Android con permiso de cámara denegado y opción manual">
  <img src="docs/evidencias/h03/asistencia-manual-registrada.png" width="210" alt="Confirmación de asistencia manual en el emulador Android">
  <img src="docs/evidencias/h04/p10-conflict.png" width="210" alt="Conflicto offline con edición local conservada y versión del servidor">
</p>

La pantalla de asistencia ofrece búsqueda y modo manual cuando la cámara está denegada. La ficha de conflicto preserva la edición local mientras solicita una decisión; no sobrescribe la versión remota sin una acción explícita. Estas imágenes son de AVD y datos sintéticos; [P16 H03](docs/evidencias/h03/p16-fisico-20261224.txt) separa confirmaciones físicas del usuario de las capturas de emulador.

## 16. Periféricos y capacidades nativas

### Cámara y QR

`AttendanceControl.tsx` solicita permiso de cámara cuando se inicia el lector. El plugin `expo-camera` solo declara uso de cámara: `microphonePermission: false` y `recordAudioAndroid: false`. La app escanea el código opaco `AGU1:<UUID>` y envía la credencial al servicio; PostgreSQL verifica evento, inscripción, organizador y ventana horaria. La vía manual usa la misma validación de servidor. Si la cámara se deniega, se mantiene la lista manual.

### Ubicación

`CampusLocation.tsx` pide permiso de primer plano al pulsar **Sugerir ubicación**, consulta el estado de servicios, obtiene la posición y solicita reverse geocoding. La sugerencia rellena solo texto editable de sede; el formulario no guarda coordenadas. El plugin de `expo-location` deshabilita permisos de ubicación en segundo plano. No se determinó si el proveedor nativo de reverse geocoding procesa coordenadas fuera del dispositivo.

### Calendario y avisos

El calendario se abre solo por una acción explícita. La integración usa el calendario elegido y persiste localmente el vínculo necesario para actualizar la misma entrada. La importación personal guarda solo el evento seleccionado en SecureStore por UID y no lo publica en Supabase. `expo-notifications` se limita a avisos locales y el plugin establece `enableRemoteNotifications: false`.

### Evidencia por plataforma

- P16 incluye confirmaciones físicas del usuario principal para lectura QR en Android/iOS; la fila del backend no incluye una columna de plataforma.
- H03 observó en AVD Android 16/API 36.1 la denegación/restauración de cámara y alternativa manual. El GPS del AVD agotó 30 segundos y no encontró localidad; se permitió reintentar y escribir manualmente.
- En iOS, el usuario confirmó localidad de ciudad/distrito/región y revocación/restauración de permisos en pruebas acotadas. No se conservaron capturas con ubicación real.
- Cámara, calendario y recordatorios H05 no tienen recorrido nativo completo; las pruebas Jest usan dobles.

## 17. Persistencia offline y sincronización

La aplicación usa una base `agenda-h04.db` de `expo-sqlite`. La configuración `useSQLCipher: true` activa SQLCipher en la compilación nativa. Al abrir la base, `offline-store.ts` consulta `PRAGMA cipher_version`; si el binario no contiene SQLCipher, falla en lugar de continuar con SQLite sin cifrar. La clave aleatoria de 256 bits se custodia en SecureStore con disponibilidad después del primer desbloqueo. Supabase Auth guarda su sesión dentro de `auth_storage`, en la misma base cifrada.

El esquema local tiene:

- `account_cache`: datos mínimos de cuenta por `user_id`.
- `event_cache`: versión del servidor y estado local por `(user_id, event_id)`.
- `event_outbox`: operación, versión base, cambio y estado pendiente/conflicto; una clave única evita dos operaciones activas para el mismo evento y cuenta.

Guardar una edición actualiza cache y outbox dentro de una transacción SQLite. El servicio intenta enviar al autenticar, al volver a primer plano, cuando `expo-network` detecta conexión y al actualizar manualmente. El UUID de operación se mantiene para reconocer reintentos. Para actualizar un evento, el servidor compara la versión base; un cambio remoto genera conflicto. La interfaz conserva la edición local y permite comparar, rebasar explícitamente sobre la versión actual o descartar la copia local.

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI as Formulario
    participant S as SQLite/SQLCipher
    participant Q as EventSyncService
    participant API as Supabase REST
    participant DB as PostgreSQL
    O->>UI: Edita sin conexión
    UI->>S: Guardar cache y outbox por UID/versión
    S-->>UI: Mostrar Pendiente de envío
    Note over UI,DB: No hay sincronización realtime entre dispositivos
    O->>UI: Recupera conexión o pulsa Actualizar
    UI->>Q: syncPending(uid)
    Q->>API: Repetir operación con UUID estable y versión base
    API->>DB: Validar sesión, propietario y versión
    alt Versión vigente
        DB-->>API: Confirmar una sola vez
        API-->>Q: Fila y versión nueva
        Q->>S: Actualizar cache y retirar operación confirmada
        S-->>UI: Mostrar estado sincronizado
    else Conflicto o permiso revocado
        DB-->>API: Rechazo/conflicto
        API-->>Q: Última versión o error
        Q->>S: Conservar edición y marcar conflicto
        S-->>UI: Solicitar resolución explícita
    end
```

P09 y P10 se ejecutaron en Android/AVD contra un Supabase sintético aislado. P09 sobrevivió a force-stop/reapertura y se sincronizó una sola vez; P10 detectó una versión remota y terminó tras el rebase explícito. La evidencia está en [P09/P10 H04](docs/evidencias/h04/p09-p10.txt). SQLCipher raw se verificó en [C03](docs/evidencias/h04/c03-sqlcipher.txt). H04 nativo iOS sigue pendiente.

Esta cola es sincronización diferida por REST, no suscripción en vivo ni propagación inmediata entre equipos. F09 se mantiene excluido por aclaración docente.

## 18. Servicios web y API REST

Supabase Auth identifica la sesión. `src/data/client.ts` crea el cliente con la URL local y clave publicable, persiste la sesión cifrada y, para peticiones de eventos, comprueba el UID activo y fija su bearer. PostgreSQL es responsable final de autorización y consistencia; ocultar un botón en la interfaz no sustituye RLS.

### Contratos principales

| Recurso | Operación | Validación/seguridad |
|---|---|---|
| `/rest/v1/eventos` | `POST` borrador; `GET` catálogo/ficha; `PATCH` con filtro de versión; `DELETE` de borrador propio | RLS restringe publicación/edición al titular habilitado. Un trigger cambia versión y hora del servidor. La app valida ID, estado y versión devueltos. |
| `/rest/v1/rpc/disponibilidad_evento` | Consulta de disponibilidad y estado propio | Devuelve solo la reserva del usuario; la lógica transaccional se ejecuta en PostgreSQL. |
| `/rest/v1/rpc/inscribirme`, `retirar_inscripcion`, `responder_oferta`, `mi_agenda` | Solicitar cupo/espera, retirarse, aceptar/rechazar y consultar agenda | UUID idempotente por operación; el servidor calcula turnos, ofertas, vencimientos y cierre. |
| `/rest/v1/rpc/mi_credencial`, `lista_asistencia`, `registrar_asistencia` | Ver QR propio, cargar lista del titular y marcar QR/manual | RPC verifica identidad, titularidad, inscripción confirmada, código opaco y ventana temporal. La tabla privada de códigos no se expone. |
| `/rest/v1/rpc/resumen_premium` | Resumen propio por período y categoría | Requiere `permisos.premium`; la función es `SECURITY INVOKER` y limita períodos a 30, 90 o 365 días. |

Los contratos, argumentos y reglas completas están en [docs/06-CONTRATO-REST.md](docs/06-CONTRATO-REST.md). Los estados de negocio también deben revisarse cuando el RPC responde HTTP 200. Las políticas pueden filtrar una actualización y devolver cero filas; por eso el cliente verifica la representación y el número de filas antes de indicar que guardó. Las restricciones PostgreSQL/errores de autorización se traducen a mensajes de corrección, permiso o sesión.

### Servicio externo

La consulta manual usa [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api), endpoint de búsqueda por nombre. El cliente envía solo el campo público `sede`, valida la respuesta con Zod, limita resultados, aplica timeout/caché/deduplicación y muestra errores/reintento. Open-Meteo devuelve coincidencias geográficas (nombre, coordenadas, región, país y zona horaria); no ofrece búsqueda garantizada de salas universitarias. La interfaz permite revisar la respuesta. Los eventos similares provienen del catálogo interno, no de Open-Meteo.

La evidencia P12 incluye un smoke HTTP 200 con tres resultados reales para una sede pública. P13 midió el cliente HTTP en Node, no navegación ni renderizado móvil. Las condiciones de uso y licencia comercial deben revisarse con Open-Meteo antes de cualquier distribución comercial; el proyecto no incorpora proxy ni un servicio de producción.

El correo de ofertas se probó solo en local con Supabase Cron y Mailpit. No se configuró un proveedor de correo externo. Las notificaciones push y el uso de Realtime permanecen desactivados.

## 19. Seguridad y privacidad

- **Identidad:** Supabase Auth gestiona sesión/renovación. Las cuentas nuevas se crean como estudiantes. Un usuario no puede asignarse organización o premium editando su perfil.
- **Autorización:** migraciones revocan privilegios por defecto y habilitan RLS sobre perfiles, permisos, eventos, inscripciones y asistencias. Las operaciones de reserva y asistencia se ejecutan en funciones con validación del actor y controles de filas.
- **Aislamiento de sesión:** `clientForUser` obtiene la sesión y comprueba su UID antes de crear un cliente de una operación; el bearer queda fijado para no cambiar propietario a mitad de una petición. La cache/outbox local también incluye UID.
- **Protección local:** SQLite requiere SQLCipher y la clave se guarda en SecureStore. La sesión Auth está en SQLite cifrado. C03 validó que la copia de prueba no se leyera con SQLite convencional sin clave. Esta evidencia no prueba seguridad absoluta del dispositivo ni una certificación criptográfica.
- **QR:** el código `AGU1` es opaco; no contiene nombre, correo ni credenciales. El servidor comprueba inscripción y evento. El usuario con inscripción en espera no obtiene una credencial válida.
- **Servicios externos:** Open-Meteo recibe la sede pública solo cuando la persona pulsa consultar; título, descripción, UID, asistentes y tokens no se envían. El sistema de geocodificación nativo de `expo-location` puede procesar coordenadas, pero su proveedor no quedó verificado.
- **Compartir:** el mensaje se construye con título, descripción pública, hora y ubicación; excluye ID interno, cuenta, QR, credenciales e inscripciones. `Share.share` no se validó con una hoja nativa/destino real.
- **Secretos:** el cliente usa una clave publicable, nunca `service_role`. `config:local` copia solo la clave publicable a `.env.local`; las claves que muestra Supabase CLI en consola no deben publicarse.

La revisión H05.06 fue estática más Jest; P11 REST sigue pendiente por el guard loopback. La exposición de puertos Docker descrita en la sección 12 limita el uso local: no usar el stack en una red no confiable ni declarar el endpoint un servicio público seguro.

## 20. Accesibilidad y usabilidad

La revisión combinó lectura del código, pruebas Jest y recorridos Android disponibles. Los mecanismos se describen por separado porque un rol en Jest no demuestra lo que anuncia un lector nativo.

- `Button`, `Field`, `Message` y `Status` centralizan roles, etiquetas, ayudas y estados. Las pantallas trasladan el foco a formularios/errores relevantes y procuran devolverlo al control que abrió un diálogo.
- En H05.06 la revisión estática calculó en sRGB los pares seleccionados: ink/white `14.71:1`, muted/paper `6.46:1`, blue/white `7.51:1`, teal/white `6.68:1`, red/paper `6.49:1` y line/paper `3.39:1`. Son mediciones de muestras de paleta, no una certificación de todas las combinaciones o estados.
- Los botones compartidos tienen mínimo de 50 dp y los campos 52 dp. El estilo no desactiva el escalado nativo; `ActivityCard` reorganiza sus elementos cuando `fontScale > 1.3`.
- Los mensajes diferencian carga, error, estado pendiente y conflicto. Ante cámara denegada hay alternativa manual; sede y lugar se pueden completar sin GPS.
- H01/H02 registraron pruebas Android limitadas con texto al 135 %, Tab/Enter y un recorrido TalkBack. H05.06 no ejecutó un recorrido actual completo de TalkBack/VoiceOver, lector iOS, teclado físico, ni validó todos los diálogos nativos.
- **P08 pendiente:** no se realizó estudio formal con participantes; no se inventan encuestas, número de usuarios, tiempos de tarea ni tasas de éxito. La inspección heurística documentada no equivale a un estudio con usuarios.

WCAG2ICT ofrece orientación informativa para aplicar WCAG a software no web; no certifica por sí misma esta aplicación. El estado P07 queda parcial y no se afirma conformidad integral.

## 21. Pruebas y rendimiento

### Metodología y comandos

Jest cubre funciones y pantallas. Los dobles sustituyen servicios nativos/API en las suites que así lo declaran. pgTAP verifica restricciones y RLS reales en PostgreSQL; los scripts REST utilizan cuentas/datos sintéticos en Supabase local. Maestro automatiza recorridos Android sobre un binario instalado. Los comandos definidos en `package.json` son:

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
npm run test:db
npm run test:rest
npm run test:reservas
npm run test:asistencia
npm run test:h05:rest
```

Ejecuta los tests de servicio solo en un backend local y aislado, con datos sintéticos; no apuntes los scripts a producción ni a una base con datos de H01. `test:asistencia` requiere la prevalidación/stack exclusivo descrito en [P16/H03](docs/03-PLAN-PRUEBAS.md#user-content-h03-asistencia-y-periféricos). No copies al repositorio la salida completa del arranque Supabase, que puede incluir claves locales.

`npm run build` ejecuta `expo export --platform android`: genera un bundle JavaScript para Android en `dist/`; **no** compila ni firma una APK.

### Resultados históricos reutilizados

No se repitieron pruebas aprobadas durante H06.05. Los resultados son ejecuciones de los hitos citados, no una corrida nueva de este README.

| Evidencia | Resultado registrado | Alcance |
|---|---|---|
| Jest consolidado H05.07 | 15 suites, 115 pruebas aprobadas; TypeScript y ESLint PASS | Suite completa existente en esa revisión. Los recuentos de pruebas focales de H05 están incluidos y no se vuelven a sumar. |
| H01 pgTAP/REST | 100 aserciones pgTAP y operaciones CRUD REST observadas | Cuenta de organizador, estudiante, edición/propiedad y eliminación de borrador en Supabase local. |
| H02 pgTAP/REST | 91 aserciones pgTAP; REST y correo local PASS | Concurrencia de cupo, orden de fila, oferta, fronteras 17:10/17:30 y Mailpit. |
| H03 pgTAP/REST | 81 aserciones pgTAP; script REST terminó exit 0 | QR, alternativa manual, autorización, marca única y límites temporales. Las confirmaciones de dispositivo físico son acotadas. |
| H04 Android | P09/P10 en AVD: reinicio con edición offline, sincronización única y conflicto/rebase; C03 SQLCipher | Stack REST sintético local; H04 nativo iOS no ejecutado. |
| H04 Maestro 2.13.0 | G03 login/reinicio de la app y G04 aislamiento entre dos cuentas en APK Android | Flujos concretos sobre APK instalada; no equivalen a suite completa/iOS. |
| H05.01 P11 | pgTAP focal en H06.01 exit 0; el CLI no capturó número de aserciones | No declarar conteo. `npm run test:h05:rest` sigue pendiente por bind Docker 0.0.0.0/[::] frente a guard loopback. |
| H05.02–H05.06 | Jest focal, TypeScript y ESLint PASS en evidencias por módulo | Calendar, Notifications y Share se probaron con dobles; no demuestran diálogo ni entrega nativa. |

Los logs y salidas completas permanecen en [`docs/evidencias`](docs/evidencias/), con plataforma, método y límites. No se agregan los recuentos de hitos como si fueran una única campaña ni se consideran los mocks evidencia de llamadas reales.

### Medición P13 de optimización HTTP

Se compararon cinco consultas repetidas al mismo cliente de Open-Meteo Geocoding, en Node, con la caché desactivada frente a activa. El primer resultado de ambas condiciones fue equivalente. La primera condición hizo cinco peticiones HTTP; en la segunda, la primera petición fue de red y las cuatro siguientes fueron cache hits.

| Métrica | Antes: caché desactivada | Después: caché activa |
|---|---:|---:|
| Solicitudes para cinco consultas iguales | 5 | 1 |
| Volumen de respuestas | 2.120 B | 424 B |

Para ese patrón repetido, la reducción observada es `1 − 1/5 = 80 %` tanto en solicitudes como en bytes de payload. La evidencia registró respuesta equivalente. La primera llamada midió 2.161 ms sin caché y 239 ms en la condición con caché; la mediana de hits fue 0 ms según un reloj `Date.now` de resolución 1 ms. Es una medición del cliente HTTP Node y del caché, no del tiempo hasta ver/usar información en Android/iOS. P13 móvil end-to-end sigue parcial.

## 22. Cumplimiento de la rúbrica y limitaciones

Los nombres y ponderaciones de R1–R9 se conservan desde la instrucción y `docs/01`. Los PDF originales citados en esa matriz están fuera del repositorio; esta autoevaluación usa sus descripciones operativas locales. **Los estados son una lectura de evidencia, no una calificación oficial ni una predicción de nota.** La evaluación completa con trazabilidad está en [H06.04](docs/evidencias/h06/h06.04-evaluacion-rubrica.md).

### Matriz R1–R9

| Indicador | Peso | Implementación y evidencia | Nivel demostrable en esta entrega | Complemento |
|---|---:|---|---|---|
| R1 · Fundamentos y arquitectura | 10 | Capas, flujo formulario→REST→agenda, SQLite/outbox y ER se explican con diagramas y enlaces a código real. H01–H04 aportan evidencia técnica. | **Acreditado documentalmente** para el alcance descrito; no implica evaluación docente. | [Decisiones](docs/02-DECISIONES-ARQUITECTURA.md), [contrato REST](docs/06-CONTRATO-REST.md), [flujo](docs/07-FLUJO-EVENTOS.md) |
| R2 · Frameworks y patrones | 12 | Composición, props/callbacks, `useQuery`, `useSubmit`, validación Zod, servicios y outbox con fragmentos de código y pruebas. | **Acreditado documentalmente** en los ejemplos citados; los dobles no prueban comportamiento nativo. | [Patrones del README](#user-content-10-patrones-de-desarrollo), [H05.07](docs/evidencias/h05/h05.07-cierre.txt) |
| R3 · Comparación tecnológica | 12 | Comparación cualitativa con criterios comunes React/Angular/Vue y React Native/Expo/Ionic/Capacitor; decisión autorizada D04. | **Acreditado documentalmente** como análisis comparativo; no se inventaron benchmarks ni se implementaron prototipos alternativos. | [D04 y antecedentes](docs/02-DECISIONES-ARQUITECTURA.md), [guion previo](docs/05-INFORME.md) |
| R4 · Diseño visual | 12 | Paleta, tipografía, jerarquía, formularios, tarjetas y capturas reales H01–H04. Contraste medido en muestras seleccionadas. | **Parcialmente acreditado**: las capturas son históricas Android y no cubren una auditoría visual integral de la versión final/iOS. | [Capturas H01–H04](docs/evidencias/), [H06.03](docs/evidencias/h06/h06.03-rendimiento-accesibilidad-perifericos.txt) |
| R5 · Interacción | 12 | CRUD, estados, inscripción, oferta, cancelación, asistencia, calendario, compartir y resolución de conflictos con estados/reintentos. | **Parcialmente acreditado**: algunas interacciones H05 dependen de mocks y no se probaron en el selector/OS real. | [Plan P01–P25](docs/03-PLAN-PRUEBAS.md) |
| R6 · Usabilidad y accesibilidad | 12 | Revisión heurística, controles, texto ampliado, contraste, roles/labels, foco y alternativas. TalkBack Android acotado. | **Parcialmente acreditado**. P07 no cubre toda la app ni lectores actuales completos; P08 no tuvo participantes. | [Auditoría H05.06](docs/evidencias/h05/h05.06-seguridad-accesibilidad.txt), [H06.03](docs/evidencias/h06/h06.03-rendimiento-accesibilidad-perifericos.txt) |
| R7 · Periféricos y rendimiento | 10 | Cámara/QR, GPS, fallback manual, emulador y benchmark HTTP de P13. | **Parcialmente acreditado**: GPS AVD agotó 30 s; faltan métricas de rendimiento visual móvil; las confirmaciones físicas no incluyen capturas ni plataforma en BD. | [P16 físico](docs/evidencias/h03/p16-fisico-20261224.txt), [P12/P13](docs/evidencias/h05/p12-p13-external-api.txt) |
| R8 · Servicios web y API | 10 | Auth, CRUD REST, RPC, RLS, respuesta externa y pruebas de servicio H01–H04. | **Parcialmente acreditado**: P11 pgTAP focal PASS sin conteo; P11 REST H05 sigue pendiente. No hay backend de producción. | [Contrato](docs/06-CONTRATO-REST.md), [matriz H06.02](docs/evidencias/h06/matriz-h06.02-f01-f13-p01-p15.txt) |
| R9 · Optimización de API | 10 | Caché/deduplicación redujeron de 5 a 1 solicitudes y 2.120 a 424 B con resultado equivalente. | **Parcialmente acreditado**: medición real en Node; no mide UI ni tiempo visual móvil end-to-end. | [Método y resultados P13](docs/evidencias/h05/p12-p13-external-api.txt) |

### Cobertura F01–F16

| Requisito | Evidencia principal | Estado y límite |
|---|---|---|
| F01 · Gestión de eventos e inscripciones | P01–P03, P18–P25; H01–H03 | Implementado; las evidencias son por hito y no se suman. |
| F02 · Notificaciones en tiempo real | Aclaración docente en `docs/01` | **Excluido**; no incumplido. El correo local de oferta y los recordatorios locales son distintos. |
| F03 · Recordatorios locales | P04, H05.02 | Lógica automatizada; entrega y permisos OS no probados. |
| F04 · Añadir/actualizar calendario | P05, H05.03 | Jest con doble; calendario nativo pendiente. |
| F05 · Importar actividad seleccionada | P06, H05.03 | Jest/SecureStore con dobles; importación nativa pendiente. |
| F06 · Calendario/avisos locales | P04–P06 | Lógica automatizada; ejecución real de Calendar/Notifications pendiente. |
| F07 · Accesibilidad y usabilidad | P07/P08, H05.06 | P07 parcial; P08 sin estudio formal. |
| F08 · Uso offline y reconexión | P09/P10, H04 | Android real PASS previo; iOS H04 nativo pendiente. |
| F09 · Sincronización entre dispositivos en tiempo real | Aclaración docente en `docs/01` | **Excluido**; la app usa consulta/actualización REST y outbox. |
| F10 · Perfil, preferencias y premium | P11, H05.01 | Perfil/preferencias implementados; P11 REST premium parcial. |
| F11 · Geocodificación y recomendaciones | P12/P13, H05.04 | Smoke HTTP real y recomendación local; no es buscador de salas ni prueba móvil e2e. |
| F12 · Compartir actividad | P14, H05.05 | Whitelist probada con mock; hoja/destino nativo pendiente. |
| F13 · Seguridad y accesibilidad | P07/P11/P15, H05.06 | Revisión estática/Jest; RLS de servicio y lector nativo conservan límites. |
| F14 · Periféricos | P16/P22/P23, H03 | Confirmaciones físicas acotadas, AVD y fallback manual; plataforma QR no queda en la BD. |
| F15 · Emuladores y depuración | P17, H03/H04 | Evidencia AVD Android 16/API 36.1; no equivale a Release/iOS. |
| F16 · REST autenticada | P03/P10/P11/P15, H01–H05 | CRUD y sesiones comprobados previamente; P11 REST H05 pendiente. |

### Cobertura P01–P25

| Caso | Evidencia/resultado histórico | Límite pendiente |
|---|---|---|
| P01 | Alta, revisión, publicación y cancelación H01 Android/REST. | No se repitió en H06.05. |
| P02 | Cupo concurrente, retiro e inscripción H02 REST/Android. | No se repitió. |
| P03 | CRUD REST H01: POST/GET/PATCH/DELETE y ausencia final comprobada. | No se repitió. |
| P04 | H05.02 Jest focal 42/42 para recordatorios locales. | Entrega/permisos nativos. |
| P05 | H05.03 Jest verifica añadir y actualizar la misma entrada. | Calendario OS real. |
| P06 | H05.03 Jest verifica selección, deduplicación y separación por UID. | Importación/permisos nativos. |
| P07 | Revisión estática, Jest y recorridos Android H01/H02 acotados. | TalkBack/VoiceOver actual completo. |
| P08 | No se realizó estudio formal de participantes. | Método, participantes, tareas y retest real. |
| P09 | Android H04 sobrevivió force-stop/reapertura y sincronizó una vez. | iOS H04. |
| P10 | Android H04 detectó versión remota y conservó/rebasó la edición local. | iOS H04. |
| P11 | pgTAP focal H06.01 exit 0, sin conteo de assertions. | REST autenticado H05 bloqueado por guard loopback. |
| P12 | Jest 4 suites/45 PASS previas; smoke Open-Meteo HTTP 200, tres resultados. | No prueba runtime móvil. |
| P13 | Cliente Node: 5→1 requests y 2.120→424 B, respuesta equivalente. | No rendimiento visual/end-to-end móvil. |
| P14 | Jest 2 suites/34 PASS previas con `Share` mockeado. | Hoja/destino real. |
| P15 | REST/pgTAP H01–H03 y auditoría H05.06 reutilizados. | Servicio P11 y lector nativo completo. |
| P16 | QR confirmado por usuario en Android/iOS; GPS y permisos con límites AVD/iOS. | BD no atribuye plataforma; no se repitió. |
| P17 | AVD Android 16/API 36.1, Expo Go 58.0.7 y APK debug/Metro. | No valida Release ni iOS. |
| P18 | Carrera por último cupo en H02 REST/pgTAP. | No se repitió. |
| P19 | Orden de fila y respuesta a oferta en H02. | No se repitió. |
| P20 | Límite de vencimiento 17:09:59/17:10 y Cron H02. | No se repitió. |
| P21 | Cierre a 17:30 con frontera de aceptación/retiro H02. | No se repitió. |
| P22 | Emisión de QR y marca única H03 REST/pgTAP. | Confirmación física no atribuida en la base. |
| P23 | Rechazo QR ajeno/revocado/no confirmado H03 pgTAP/REST. | No se repitió. |
| P24 | Oferta por correo y deduplicación H02 Mailpit/Cron/REST. | No es push ni correo externo. |
| P25 | Aforo, vacantes, ofertas y cancelación H02 pgTAP/REST. | No se repitió. |

### Límites académicos y de plataforma

- La evaluación de cada indicador es una autoevaluación basada en código y evidencia enlazada; el puntaje corresponde exclusivamente al docente.
- P07 sigue parcial; P08 no tiene estudio formal con participantes.
- P11: pgTAP focal aprobado en H06.01 sin conteo exacto; REST H05 no se ejecutó porque el stack Docker publicó `0.0.0.0`/`[::]` y el script exige loopback.
- P13 es medición del cliente HTTP en Node, no rendimiento visual móvil end-to-end.
- Calendar, Share y recordatorios H05 tienen lógica automatizada, pero faltan validaciones nativas completas.
- H04 iOS tiene export JS y prebuild/autolinking estático, no `pod install`, Xcode, simulador ni runtime. H05 nativo también está pendiente.
- F02 y F09 están excluidos por aclaración docente.
- Por decisión del equipo, este README es el documento principal de presentación. `docs/01` conserva una referencia de la pauta a un informe Word/PDF separado de seis páginas. No consta autorización docente para omitirlo; si la pauta original lo exige además del README, ese requisito formal debe confirmarse.

## 23. Conclusiones y referencias

Agenda universitaria integra un cliente móvil React Native con Supabase Auth, PostgREST y PostgreSQL, y añade una persistencia cifrada que distingue cache local, operaciones pendientes y cambios confirmados. La separación permite explicar qué resuelve la interfaz, qué valida el cliente y qué debe imponer el servidor. Las pruebas H01–H04 acreditan flujos de servicio, cupos, asistencia y recuperación offline en sus plataformas señaladas; el resultado no se extiende automáticamente a iOS ni a módulos nativos H05.

El trabajo también deja límites verificables. El lector de pantalla y la usabilidad requieren recorridos adicionales; P08 no se realizó. P11 REST no se acreditó en H05 por el bind de Docker, y la optimización medida en P13 corresponde al cliente HTTP Node, no al tiempo visual móvil. Los datos se mantienen locales/de prueba y no se presenta una instancia de producción.

### Referencias oficiales

- [React — Quick Start](https://react.dev/learn) · [Angular — What is Angular?](https://angular.dev/overview) · [Vue — Introduction](https://vuejs.org/guide/introduction.html).
- [React Native 0.88 — Core Components and Native Components](https://reactnative.dev/docs/0.88/intro-react-native-components) · [Expo — Development builds](https://docs.expo.dev/develop/development-builds/introduction/).
- [Ionic React Overview](https://ionicframework.com/docs/react/overview) · [Capacitor documentation](https://capacitorjs.com/docs).
- [Expo SDK 58 — SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) · [SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) · [Calendar](https://docs.expo.dev/versions/v58.0.0/sdk/calendar/) · [Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/) · [Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/).
- [Supabase Auth con React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native) · [Supabase local CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase database testing](https://supabase.com/docs/guides/database/testing).
- [PostgreSQL 17 — Row Security Policies](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) · [PostgREST — API](https://docs.postgrest.org/en/stable/references/api.html).
- [Open-Meteo — Geocoding API](https://open-meteo.com/en/docs/geocoding-api) · [Open-Meteo — Terms and Privacy](https://open-meteo.com/en/terms).
- [Jest 30.5 — Getting Started](https://jestjs.io/docs/getting-started) · [Maestro documentation](https://docs.maestro.dev/).
- [W3C — WCAG2ICT](https://www.w3.org/TR/2025/NOTE-wcag2ict-22-20251211/), orientación informativa para aplicar WCAG 2.2 a software no web; no es una certificación de esta app.

### Documentación complementaria del repositorio

[Requisitos y rúbrica](docs/01-REQUISITOS-RUBRICA.md) · [Decisiones de arquitectura](docs/02-DECISIONES-ARQUITECTURA.md) · [Plan P01–P25](docs/03-PLAN-PRUEBAS.md) · [Bitácora](docs/04-BITACORA.md) · [Guion previo del informe](docs/05-INFORME.md) · [Contrato REST](docs/06-CONTRATO-REST.md) · [Flujo de eventos](docs/07-FLUJO-EVENTOS.md) · [Plan de desarrollo](docs/08-PLAN-DESARROLLO.md) · [Evidencias por hito](docs/evidencias/)
