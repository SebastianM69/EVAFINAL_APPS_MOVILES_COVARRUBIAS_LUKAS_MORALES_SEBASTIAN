# Agenda de actividades universitarias

**Examen transversal · Desarrollo de Aplicaciones Móviles · IP San Sebastián**

**H03 · Asistencia y periféricos. Cerrado con límites y publicado en `main` (`879a42e`); revisión del equipo aprobada.** El usuario principal acepta el funcionamiento al 100% y confirmó GPS y lectura óptica QR en Android/iOS, además de revocación/restauración de Cámara en iOS. H04 Android quedó integrado mediante PR #1 (`17d7f86`); iOS nativo H04 sigue pendiente. H05 se integró en `main` mediante [PR #2](https://github.com/SebastianM69/EVAFINAL_APPS_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/pull/2), merge `cb3fbbec5a24692014720219e73bcac71a6db3e3`; `main` y `origin/main` coinciden en ese commit. Se conservan `h04/ci-maestro` (`69e28ff2`) y `h05/complementarias` (`9c8c0cd0`). H05.01–H05.06 están integrados; suite Jest completa 15 suites/115 PASS, TypeScript, ESLint y `git diff --check` PASS. P11 pgTAP focal reportó exit 0 en H06.01, pero P11 REST sigue pendiente por el guard loopback. P07 es parcial; P13 end-to-end móvil, Share/calendario/permisos nativos H05 e iOS nativo H04 pendientes. H06.00 cerrado; H06.01 recuperación operativa, aislamiento de red pendiente y stack temporal detenido; H06.02 no iniciado. El README será el documento académico principal en H06.05; si la pauta original exige además un informe independiente, verificar ese requisito formal con el docente. [Matriz de cierre H05](docs/evidencias/h05/h05.07-cierre.txt) · [Estado H06.01](docs/evidencias/h06/h06.01-supabase-recovery.txt).

[Retomar H04](docs/04-BITACORA.md#checkpoint-h04) · [Pruebas H04 y límites](docs/03-PLAN-PRUEBAS.md#h04-persistencia-y-recuperación) · [C03 SQLCipher raw 7/7](docs/evidencias/h04/c03-sqlcipher.txt) · [Correcciones F01–F04](docs/evidencias/h04/f01-f04-corrections.txt) · [Hallazgos P1 del diferencial](docs/evidencias/h04/review-p1-followups.txt) · [Evidencia P09/P10](docs/evidencias/h04/p09-p10.txt) · [Export estático iOS y límite nativo](docs/evidencias/h04/ios-export.txt) · [Incidencia y evaluación de runners G01](docs/evidencias/h04/ci-runners.txt) · [Retomar H03](docs/04-BITACORA.md#checkpoint-h03) · [Pruebas y límites](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos) · [Informe de revisión](docs/evidencias/h03/informe-revision-h03-20261224.md) · [pgTAP (81/81)](docs/evidencias/h03/pgtap.txt) · [REST](docs/evidencias/h03/rest.txt)

### H02 · Inscripción y lista de espera

La agenda muestra los cupos disponibles. Si se libera uno, quien encabeza la fila recibe una oferta en **Mi agenda** y por correo local. La reserva se confirma al aceptar, no al leer el mensaje.

[Retomar H02](docs/04-BITACORA.md#checkpoint-h02) · [Pruebas y límites](docs/03-PLAN-PRUEBAS.md#h02-reservas-y-espera) · [Carrera por el último cupo](docs/evidencias/h02/rest.txt) · [Correo recibido](docs/evidencias/h02/correo.png) · [Encargo original](00-PLAN-DE-IMPLEMENTACION-INICIAL.md)

| Explorar | Mi agenda | Oferta |
|---|---|---|
| ![Taller con un cupo libre](docs/evidencias/h02/interfaz/explorar.png) | ![Reserva confirmada](docs/evidencias/h02/interfaz/mi-agenda.png) | ![Cupo reservado con plazo y respuesta](docs/evidencias/h02/interfaz/oferta.png) |

### Recorrido anterior de H01

| Acceso | Explorar | Mis eventos |
|---|---|---|
| ![Acceso a Agenda universitaria con la ilustración del campus](docs/evidencias/h01/interfaz/acceso.png) | ![Lukas Covarrubias en la agenda del campus](docs/evidencias/h01/interfaz/explorar-lukas.png) | ![Sebastian Morales en Mis eventos](docs/evidencias/h01/interfaz/mis-eventos-sebastian.png) |

[Recuperación en dos pasos, correo y teclado](docs/03-PLAN-PRUEBAS.md#interfaz-de-h01) · [Crear una actividad](docs/03-PLAN-PRUEBAS.md#editor-de-actividades) · [Revisión antes de publicar](docs/evidencias/h01/interfaz/tab-resumen-100.png) · [Ficha de estudiante](docs/evidencias/h01/ficha-estudiante.png)

Para guardar un borrador basta el título. Al revisar una publicación, el editor lleva al primer campo incorrecto. Si falta el aforo, muestra la indicación encima del campo y solicita el teclado numérico. [Validación de cupos y TalkBack en Android](docs/03-PLAN-PRUEBAS.md#aforo-y-accesibilidad-en-android).

En Android, Tab mantiene el teclado entre campos de escritura y lo cierra al pasar a un botón. Si el encabezado no cabe junto a **Volver a editar**, el nombre de la app pasa a la línea siguiente. [Navegación con Tab y texto al 135 %](docs/03-PLAN-PRUEBAS.md#navegación-con-tab-y-texto-ampliado).

## Qué problema resuelve

La aplicación reúne talleres, charlas y otras actividades universitarias. Toda cuenta empieza como estudiante. Puede buscar y filtrar actividades, inscribirse, retirarse y consultar sus turnos y ofertas. Solo los organizadores habilitados pueden crear, editar, publicar o cancelar sus actividades y eliminar sus borradores. Pueden participar en actividades ajenas, nunca en las propias. H03 registra asistencia por QR o lista manual para inscripciones confirmadas.

## Complementos · H05.01–H05.06

**Preferencias y recordatorios:** categorías, activación y anticipación se guardan en el perfil. H05.02 programa avisos locales para eventos publicados con inscripción confirmada, usando la anticipación configurada. Solicita permiso al activar; si se deniega, no se activa la preferencia. Actualiza o cancela avisos al cambiar el evento, retirar la inscripción, desactivar preferencias o cerrar sesión. No usa push ni servicios externos.

**Premium:** el resumen de asistencias se agrupa por mes y categoría en el backend. `public.permisos.premium` controla el acceso; habilitar y revocar requiere un entorno autorizado de Supabase. No hay administración móvil, pagos ni suscripciones.

**P04 automatizado.** `expo-notifications` `~58.1.12`; 3 suites, 42/42 pruebas focales, TypeScript y ESLint PASS. Las pruebas usan dobles; no demuestran entrega nativa. No se recompiló ni ejecutó Android/iOS.

**P11 parcial.** Jest 31/31, TypeScript y ESLint tienen evidencia previa. pgTAP y REST aislado siguen sin ejecutar: el contenedor DB falló con `exec format error`. [Resultados P11](docs/evidencias/h05/p11-preferencias-premium.txt) · [P04 y límites nativos](docs/evidencias/h05/p04-recordatorios-locales.txt).

**P05/P06 automatizados.** `expo-calendar ~58.0.8`; 3 suites, 38/38 pruebas focales, TypeScript y ESLint PASS. Se prueba selección explícita, actualización de la misma entrada, deduplicación, aislamiento UID, zona horaria y día completo con dobles. No se ejecutó calendario nativo ni se acreditan permisos/eventos reales. [Evidencia](docs/evidencias/h05/p05-p06-calendario.txt).

**P12/P13 · API externa.** Open-Meteo Geocoding se consulta al pedir información del lugar; solo transmite `sede`. Las sugerencias similares vienen del catálogo local. 4 suites/45 PASS, TypeScript/ESLint PASS. Benchmark HTTP real: 5→1 solicitudes, 2120→424 B con respuesta equivalente; P13 end-to-end móvil pendiente. [Fuente, términos, muestra real y medición](docs/evidencias/h05/p12-p13-external-api.txt).

**Compartir eventos (H05.05/F12).** Desde la ficha publicada se revisa el contenido público antes de abrir la hoja nativa `Share`. La prueba automatizada valida el filtro de datos; hoja, destino y entrega reales siguen pendientes. [P14](docs/evidencias/h05/p14-compartir-eventos.txt).

**Seguridad y accesibilidad (H05.06/F13).** Roles, permisos, RLS, privacidad y componentes accesibles se revisaron estáticamente; las correcciones y límites están en [la matriz de H05.06](docs/evidencias/h05/h05.06-seguridad-accesibilidad.txt). P07 no aprueba TalkBack/VoiceOver completo; P11 está bloqueado por Docker.

**Cierre H05.07.** Los siete cambios de hito están integrados por PR #2. Jest completo 15/115, TypeScript y ESLint PASS. P11, P07, P13 y las pruebas nativas pendientes se conservan en [la matriz consolidada](docs/evidencias/h05/h05.07-cierre.txt).


## Ejecutar la aplicación en local

Entorno comprobado: Windows, Node.js 24.19.0, npm 11.17.0, Docker Desktop con motor 29.10.1, Supabase CLI 3.7.0 incluida en el proyecto y un emulador Android 16 (36.1, x86_64). Usar Bash desde la raíz y abrir Docker Desktop antes de comenzar. En una copia nueva:

```bash
npm ci
docker network inspect agenda-h01-local >/dev/null 2>&1 || docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 agenda-h01-local
npm run db:start
if [ ! -f .env.local ]; then npm run config:local; fi
```

Supabase utiliza la [configuración local](supabase/config.jsonc) y las [migraciones](supabase/migrations/). La API usa el puerto 54321, PostgreSQL el 54322 y el buzón de pruebas [Mailpit](http://127.0.0.1:54324) el 54324. `config:local` crea `.env.local` con la URL y la clave publicable. No sobrescribe archivos ni copia claves administrativas. Consultar [.env.example](.env.example).

**Aislamiento:** usar solo datos sintéticos en una red de confianza. Docker Desktop publicó esos tres puertos en todas las interfaces incluso con la opción de red indicada. Restringir las conexiones entrantes desde el host. No publicar `.env.local`, la salida de arranque de Supabase, códigos del correo ni sesiones.

**Si ya existe una base H01:** conservar las cuentas y el volumen. No iniciar dos instancias sobre el mismo volumen ni usar `db reset`. Con la instancia local de la CLI en marcha, aplicar las migraciones pendientes con `npx supabase migration up --network-id agenda-h01-local` desde la raíz. La CLI 3.7.0 apunta a la base local por defecto. Comprobar que está aplicada la [migración de reservas](supabase/migrations/20261223000000_reservas.sql) antes de iniciar el móvil.

**Correo de ofertas:** mantener `npm run correo` en otra terminal durante la demostración. Entrega a [Mailpit](http://127.0.0.1:54324), nunca a buzones externos. Para despachar solo los avisos listos y salir, usar `npm run correo -- --una-vez`. La asignación y el vencimiento funcionan en PostgreSQL aunque el proceso de correo esté detenido.

### Abrir la app

Con un solo emulador iniciado, conectar los dos puertos y mantener Metro abierto en esta terminal. Con varios dispositivos, indicar `-s` y el identificador del emulador en cada comando `adb`.

```bash
adb reverse tcp:54321 tcp:54321
adb reverse tcp:8081 tcp:8081
npm start -- --port 8081 --max-workers 1
```

H04 necesita una compilación nativa con SQLCipher. Expo Go no incluye SQLCipher y no sirve para comprobar esta funcionalidad. Sigue [Compilar la APK de depuración](#compilar-la-apk-de-depuración-en-windows), instala esa APK y ábrela desde el launcher mientras Metro está activo.

La APK nativa debug con SQLCipher se compiló e instaló. En Android se abrió y reabrió la base cifrada; P09 comprobó sesión/outbox tras force-stop y P10 el conflicto/resolución real. El bundle iOS exportó y el prebuild temporal confirmó `expo.sqlite.useSQLCipher=true` con `ExpoSQLite` y `ExpoSecureStore` autolinked. Sin CocoaPods/Xcode ni dispositivo Apple, no valida compilación, Keychain ni Auth/P09/P10 nativos. Cerrar sesión elimina la sesión Auth; no borra el cache ni la cola locales. Si se olvida la contraseña, solicitar el código desde **Olvidé mi contraseña**, leer el mensaje en Mailpit y usarlo antes de 10 minutos. La app vuelve al acceso después del cambio.

### Preparar y probar los roles

1. Registrar dos cuentas de prueba desde la app. Por ejemplo, `responsable@agendauniversitaria.com` y `asistente@agendauniversitaria.com`. Ambas deben empezar sin **Mis eventos**.
2. En una terminal administrativa del entorno local, habilitar solo a la primera. El comando debe devolver `UPDATE 1`. Para revocar, repetirlo con `false` en lugar de `true`.

```bash
docker exec -i supabase_db_agenda-universitaria-h01 psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "UPDATE public.permisos AS p SET organizador = true FROM auth.users AS u WHERE p.id = u.id AND u.email = 'responsable@agendauniversitaria.com';"
```

3. Con la cuenta habilitada, pulsar **Actualizar**, entrar en **Mis eventos** y crear un borrador con título y sala. Editar la sala y comprobar la versión. Eliminar el borrador con confirmación.
4. En **Mis eventos**, elegir **Crear actividad**. Completar la información general y la ubicación. Elegir el día en el [calendario](docs/evidencias/h01/interfaz/selector-fecha.png) y la hora en el [reloj](docs/evidencias/h01/interfaz/selector-hora.png). El inicio debe quedar a más de 30 minutos y el término debe ser posterior, en hora de Santiago. Escribir el aforo o ajustarlo con **−** y **+**. Pulsar **Revisar publicación** para ver el resumen. Solo **Confirmar publicación** hace visible la actividad.
5. Cerrar sesión y entrar con la otra cuenta. Buscar el taller por título y tipo, abrirlo y comprobar que no se ofrecen acciones de gestión. Si el titular cambia la sala, pulsar **Actualizar** o **Actualizar ficha**.
6. Volver como titular y cancelar con motivo. La publicación sale de **Explorar** y conserva su historial en **Mis eventos**.

En una base nueva, `npm run demo` prepara las siguientes [cuentas de demostración](scripts/demo.mjs). Usarlas solo con Supabase local y [Mailpit](http://127.0.0.1:54324), sin envío a buzones externos.

| Nombre visible | Correo de acceso | Rol |
|---|---|---|
| Lukas Covarrubias | `organizador@agendauniversitaria.com` | Organizador |
| Sebastian Morales | `organizador2@agendauniversitaria.com` | Organizador |
| Emilia Rojas | `estudiante@agendauniversitaria.com` | Estudiante |

En la base de revisión ya están actualizadas. Para entrar con la segunda cuenta, usar **organizador2** antes de la arroba y la misma contraseña de antes. No es necesario volver a ejecutar el script.

Definir `AGENDA_DEMO_PASSWORD` en el entorno local con una contraseña de prueba de al menos ocho caracteres. No guardarla en el proyecto. Si las cuentas ya existen, el script requiere su contraseña y comprueba que sean de la demo. No restablece accesos. Para recuperar una cuenta, usar **Olvidé mi contraseña** con su correo actual y consultar el código en Mailpit.

### Probar el último cupo

1. Como titular, publicar una actividad con aforo 1 e inicio a más de 30 minutos. Como estudiante, elegir **Inscribirme** y abrir **Mi agenda**.
2. En la cuenta del segundo organizador, abrir la misma ficha y elegir **Unirme a la lista de espera**. Verificar el primer lugar en la fila. Si otro usuario ganó el último cupo, la app pide consentimiento antes de entrar en espera.
3. Desde la ficha de la estudiante, pulsar **Retirarme** y confirmar. En la otra cuenta, actualizar **Mi agenda** y comprobar la misma fecha límite en el buzón. Elegir **Aceptar cupo** o **Rechazar oferta**. Una oferta reserva el cupo durante una hora como máximo, sin sobrepasar el cierre.
4. Actualizar después de un cambio de sala o de una cancelación. La actividad cancelada sale de **Explorar** y su motivo se conserva en el historial. Inscribirse, retirarse y responder requieren conexión y dejan de estar disponibles 30 minutos antes del inicio.

### Repetir las comprobaciones

```bash
npx expo install --check
npx expo-doctor
npm ls --depth=0
npm run typecheck
npm run lint
npm test -- --runInBand tests/offline-sync.test.ts tests/screens.test.tsx tests/attendance-control.test.tsx
npm test
npm run test:db
npm run test:rest
npm run test:reservas
npm run build -- --max-workers 1
```

La prueba REST H03 se ejecuta con `npm run test:asistencia` únicamente contra el stack desechable que valida el preflight descrito en [H03](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos). Rechaza H01 y `.env.local`; nunca combinarla con `npm run db:start`.

Jest usa dobles en las pantallas. Ejecutar las pruebas de servicio en Supabase local aislado, sin ofertas ni turnos pendientes. Detener `npm run correo` antes de `test:reservas`: la prueba controla sus propios intentos de entrega y usa el buzón local. pgTAP revierte la transacción y los dos recorridos REST retiran sus cuentas y talleres sintéticos. `npm run build` exporta JavaScript para Hermes a `dist/`. **No genera una APK.**

### Compilar la APK de depuración en Windows

Se usaron JDK 21.0.12.1, Android SDK 37, Build Tools 37.0.0, NDK 27.1.12297006 y CMake 3.22.1. El proyecto ahora vive en `D:/EVAFINAL_APPS_MOVILES_LUKAS_COVARRUBIAS_SEBASTIAN_MORALES`; definir `JAVA_HOME` y `ANDROID_HOME`. Usar una copia de compilación en una carpeta vacía de ruta corta, fuera del proyecto, con espacio para dependencias y Gradle. No copiar `.env.local`: Metro sirve el JavaScript desde la raíz y lee esa configuración allí. Definir `NATIVE_DIR` con esa carpeta. En Bash, desde la raíz:

```bash
(
  set -e
  : "${NATIVE_DIR:?Indica una carpeta de compilación vacía y de ruta corta}"
  cp -r src app.json tsconfig.json package.json package-lock.json "$NATIVE_DIR/"
  cd "$NATIVE_DIR"
  mkdir -p temp
  export TEMP="$PWD/temp" TMP="$PWD/temp" GRADLE_USER_HOME="$PWD/gradle" CI=1
  npm ci --no-fund --no-audit
  npx expo prebuild --platform android --no-install
  cd android
  NODE_ENV=development ./gradlew.bat :app:assembleDebug \
    -Pexpo.android.cmakeObjectPathMax=240 -PreactNativeArchitectures=x86_64 \
    -Pkotlin.compiler.execution.strategy=in-process \
    '-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=768m -XX:+UseSerialGC' \
    --max-workers=2 --no-parallel --no-daemon --console=plain
  adb install -r app/build/outputs/apk/debug/app-debug.apk
)
```

La opción de CMake evita el error de Ninja `Filename longer than 260 characters` sin cambiar el registro de Windows. Esta APK es para el emulador x86_64, no para distribución. Usa el código servido por Metro desde el proyecto original. Con los puertos conectados y Metro listo, abrir **Agenda universitaria**. Si intenta conectarse a `10.0.2.2` y recibe HTTP 403, abrir el menú con `adb shell input keyevent 82`, elegir **Change Bundle Location**, indicar `127.0.0.1:8081`, aplicar y volver a abrir la app.

Para terminar, cerrar sesión, detener Metro con Ctrl+C y detener los servicios locales con `npx supabase stop` desde la raíz. No usar `--no-backup` ni reiniciar la base para repetir las pruebas.

## Demostración prevista para el examen completo

H01 y H02 cubren el acceso, la gestión, las inscripciones y las ofertas locales. H03 incorpora asistencia por QR o lista manual y una sugerencia GPS opcional; [pruebas, evidencias y límites](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos).

1. Un organizador inicia sesión, crea un taller y lo publica.
2. Una estudiante consulta la ficha, se inscribe y ve el taller en su agenda.
3. Con aforo completo, otra persona se anota en la fila. Un retiro genera una oferta para el primer turno por un máximo de una hora. Se muestra en la app y se avisa por correo. Solo se confirma al aceptar.
4. La sala cambia. Una actualización muestra el nuevo lugar. La estudiante intenta modificar el taller mediante la API y se comprueba que los datos quedan intactos.
5. Treinta minutos antes del inicio cierran las inscripciones y retiros. Desde entonces hasta el término, el titular registra asistencia por QR o lista manual; el límite exacto se probó en [H03](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos).
6. En un caso separado, el organizador elimina un borrador y cancela otra actividad publicada. El historial de la actividad cancelada permanece disponible.

El profesor recomienda una API REST con autenticación y CRUD de eventos. Excluye de la evaluación las notificaciones y la sincronización de datos en tiempo real, y asigna poco peso al calendario. El proyecto conserva el uso sin red y la actualización de pendientes al reconectar.

## Justificación de la elección tecnológica

El profesor autorizó el uso de **TypeScript, React Native y Expo** como alternativa a Ionic y Capacitor para este examen. Conservamos React y Node.js. Para la autenticación, la base de datos y la API REST elegimos **Supabase con PostgreSQL**.

Tomamos dos decisiones distintas. En el teléfono mantenemos las herramientas que usamos en [EVA3](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/tree/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561) para trabajar con permisos, navegación y almacenamiento local. En EVA3 las tareas eran privadas. En este examen un taller admite a muchos estudiantes y cada estudiante puede asistir a varios talleres. Cambiamos de Firebase a Supabase para representar esa relación en PostgreSQL, controlar duplicados con una restricción y exponer el CRUD mediante la API REST del mismo servicio.

Los ejemplos siguen un mismo taller, **Introducción a Git**, utilizado en las [pruebas REST](scripts/rest.mjs). En las capturas del emulador el taller se llama **Git en equipo**. Se distingue el alcance actual de las propuestas posteriores.

### 1. El organizador elige la sala desde el teléfono

En H01 la sala se escribe en la sección **Ubicación** del [formulario](src/components/EventForm.tsx) y se comprueba en el [resumen](docs/evidencias/h01/interfaz/revision-editor.png). Desde H03, el formulario incluye una sugerencia GPS opcional; revisa sus [resultados y límites](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos).

[Ionic React](https://ionicframework.com/docs/react/overview) y [Capacitor](https://capacitorjs.com/docs) permiten construir una interfaz web con HTML y CSS y acceder a funciones del dispositivo. Serían una opción natural si partiéramos de un portal web que quisiéramos llevar al teléfono. El antecedente del equipo es una aplicación móvil que ya trabaja con [vistas nativas de Android e iOS](https://reactnative.dev/docs/intro-react-native-components).

El [componente de ubicación de H03](src/components/CampusLocation.tsx) solicita permiso solo al tocar **Sugerir ubicación**. Usa [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) para sugerir ciudad, distrito o región; no guarda coordenadas y deja el lugar manual. El usuario reportó que la sugerencia física anterior era demasiado precisa; tras limitarla, las regresiones UI pasaron, pero no hubo repetición física. El AVD agotó el tiempo de geocodificación; el proveedor no se verificó. Véanse los [resultados y límites](docs/03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos).

React y TypeScript también se pueden utilizar con Ionic. La ventaja para este equipo es conservar el código de interfaz y permisos que supere las pruebas del nuevo proyecto. El costo es comprobar los permisos, la navegación y la accesibilidad en cada plataforma. Por ejemplo, el [botón de retorno de EVA3](https://github.com/SebastianM69/EVA3_APP_MOVILES_COVARRUBIAS_LUKAS_MORALES_SEBASTIAN/blob/b3db4e53e24b04ff7cbb7f18a988dab9a9fe7561/src/components/BackButton.tsx) todavía anuncia «Volver a mis tareas». Al adaptarlo para la ficha deberá anunciar «Volver a la agenda» al lector de pantalla.

### 2. El organizador guarda un cambio de sala sin conexión

H04 Android quedó integrado en `main` con PR #1, commit `17d7f86`; la validación nativa iOS H04 sigue pendiente. [La configuración](app.json) activa SQLCipher; [offline-store.ts](src/data/offline-store.ts) exige `PRAGMA cipher_version` y falla cerrada si el binario no lo incluye. SecureStore guarda la clave local. La escritura local y el outbox ocurren en una transacción. La [capa de eventos](src/data/events.ts) cachea cuenta, agenda y fichas por UID; el [sincronizador](src/data/event-sync.ts) conserva el ID de operación, publica borradores con UUID estable y actualiza actividades con control de versión. Las rutas REST usan el bearer de la cuenta capturada, no la sesión que otra cuenta pudiera abrir después.

La interfaz etiqueta los cambios **Pendiente de envío** y conserva el borrador cuando hay conflicto. El organizador puede comparar la última versión, conservar su edición con un rebase explícito o descartar su edición y volver al servidor. El servidor sigue siendo la única confirmación de publicación. La agenda reintenta al reconectar, volver al primer plano y pulsar **Actualizar**; no hay suscripciones realtime ni push.

**Validación H04 observada:** 5 suites, 47/47 pruebas focales; typecheck y lint. La APK Android SQLCipher y P09/P10 REST se validaron antes de la integración con stack H04 loopback aislado. En iOS pasó el export JS y el prebuild/autolinking temporal registró SQLCipher, ExpoSQLite y ExpoSecureStore. No hubo `pod install`, compilación ni runtime. Los cuatro despachos G01 no ejecutaron un build iOS; véanse [resultados y compatibilidad](docs/evidencias/h04/ci-runners.txt). H01/H03 intactos.

### 3. Una estudiante se inscribe dos veces

La estudiante abre la misma [ficha](src/app/eventos/%5Bid%5D.tsx) desde el catálogo o [Mi agenda](src/components/MyAgenda.tsx). Al pulsar **Inscribirme**, el [control de participación](src/components/Participation.tsx) desactiva el botón y espera la respuesta. El [cliente REST](src/data/reservations.ts) comprueba que la respuesta corresponda al taller. Si la conexión falla, **Reintentar** conserva el identificador de la solicitud.

La [base](supabase/migrations/20261223000000_reservas.sql) conserva una sola inscripción por persona y evento. Un reintento no vuelve a ejecutar un retiro ni acepta una oferta diferente. Si dos personas piden el último cupo, el servicio respeta el orden y solo agrega a la segunda a la fila si dio su consentimiento. Véanse las [pruebas de pantalla](tests/screens.test.tsx), la [prueba simultánea](scripts/reservas.mjs) y los [resultados de H02](docs/03-PLAN-PRUEBAS.md#h02-reservas-y-espera).

### 4. Una cuenta de estudiante intenta publicar

Implementado en H01: [alta y políticas de PostgreSQL](supabase/migrations/20261221000000_acceso_y_eventos.sql), [acciones por perfil](src/events/model.ts) y [pruebas de permisos](supabase/tests/database/acceso_y_eventos.test.sql).

[Supabase Auth](https://supabase.com/docs/guides/auth/quickstarts/react-native) identifica a quien inicia sesión. Las cuentas nuevas comienzan como estudiantes. La habilitación de organizadores se administra directamente en Supabase. Como el registro nunca asigna privilegios de publicación, podemos prescindir de un panel administrativo dentro de la app.

El estudiante puede consultar el taller. Si intenta cambiar la sala mediante una petición directa, los [permisos y las políticas de seguridad por fila](https://supabase.com/docs/guides/api/securing-your-api) impiden la modificación. La base comprueba la habilitación vigente y la propiedad del evento. En la prueba, solo el titular cambió la sala. La estudiante y el organizador ajeno recibieron una lista vacía de filas modificadas incluso con HTTP 200.

### 5. La agenda solicita solo los datos que necesita

El CRUD y el control de versión funcionan en H01. El [listado base](src/data/events.ts) todavía consulta todas las columnas en páginas de 20. La proyección y la mejora de rendimiento son una hipótesis para P13, no un resultado medido.

La [API REST de Supabase](https://supabase.com/docs/guides/api) expone los recursos con PostgREST. El organizador puede crear un borrador con `POST`, consultarlo con `GET`, modificarlo con `PATCH` y eliminarlo con `DELETE`. La cancelación de un taller publicado conserva su ficha y sus inscripciones, sin ofrecer nuevos cupos.

La agenda necesita título, hora y lugar. La descripción completa se consulta al abrir la ficha. Esta es la línea de petición propuesta para la primera página de actividades publicadas. Se omiten las cabeceras de sesión.

```http
GET /rest/v1/eventos?select=id,titulo,inicio,lugar,estado&estado=eq.publicado&order=inicio.asc,id.asc&limit=20 HTTP/1.1
```

Compararemos esta [selección de columnas](https://docs.postgrest.org/en/stable/references/api/tables_views.html#vertical-filtering) con una consulta que traiga todos los campos permitidos para los mismos 20 eventos de prueba, en el mismo orden. Mediremos bytes transferidos, número de solicitudes y tiempo hasta que se pueda usar la lista. También abriremos una ficha para comprobar cuál es el costo total del recorrido completo. Solo afirmaremos una mejora si las mediciones la demuestran.

### Cómo defenderemos la elección con evidencia

| Situación | Prueba prevista | Evidencia que esperamos obtener |
|---|---|---|
| El organizador deniega el GPS | P07 y P16 · Dispositivo con permiso rechazado y lector de pantalla | Formulario operable y sala guardada manualmente |
| Se pierde la red al editar | P09 y P10 · Reinicio, reconexión y edición concurrente | Estado pendiente conservado y cambio confirmado una sola vez o conflicto visible |
| La estudiante reintenta | P02 · Componente de React y dos solicitudes con la misma identidad | Ficha y agenda consistentes, una inscripción en PostgreSQL |
| Un usuario intenta publicar sin permiso | P11 y P15 · Peticiones con tres cuentas y pruebas de políticas | Solo el organizador titular modifica la sala de su taller |
| Se consulta la agenda | P03 y P13 · CRUD y comparación con datos equivalentes | Respuestas verificables y mediciones reproducibles |

Usamos [Jest y React Native Testing Library](https://docs.expo.dev/develop/unit-testing/) para mensajes y estados de pantalla y [pruebas de PostgreSQL](https://supabase.com/docs/guides/database/testing) para las reglas de datos. La [cobertura por plataforma](docs/03-PLAN-PRUEBAS.md) separa la simulación de las pruebas con Supabase y el emulador.

## Correspondencia con las indicaciones del examen

| Indicación de la pauta | Enfoque del proyecto | Cómo se verificará |
|---|---|---|
| Ionic CLI y Node.js | Expo CLI y Node.js | Instalación limpia, versiones fijadas y compilación reproducible |
| Angular, React o Vue | React con TypeScript estricto | Componentes, propiedades, estado, hooks y comprobación de tipos |
| HTML, CSS e interfaz de Ionic | Componentes nativos y `StyleSheet` | Formularios, listas, navegación, contraste, tamaños de texto y estados |
| Capacitor para push | Avisos en tiempo real excluidos de la evaluación. Se conservan recordatorios locales en el plan. | Programación y cancelación local, si el usuario habilita el permiso |
| Capacitor para calendario | Expo Calendar como propuesta de alcance acotado | Añadir, actualizar e importar desde un calendario del dispositivo, detallando los límites |
| WCAG y accesibilidad de Ionic | Criterios aplicables a software móvil, API nativas y pruebas de uso | Lector de pantalla, navegación por teclado, foco y contraste |
| Pruebas como Jest y Appium | Jest, React Native Testing Library y piloto de automatización móvil | Resultados por entorno, incluidos permisos, aislamiento y sincronización |

## Guía de lectura

| Documento | Uso |
|---|---|
| [01 · Requisitos y rúbrica](docs/01-REQUISITOS-RUBRICA.md) | Nueve indicadores, 100 puntos y condiciones verificables |
| [02 · Decisiones y arquitectura](docs/02-DECISIONES-ARQUITECTURA.md) | Base técnica, evaluación de módulos de EVA3, roles y límites |
| [03 · Plan de pruebas](docs/03-PLAN-PRUEBAS.md) | Veinticinco casos, recorrido demostrativo y protocolo de medición |
| [04 · Bitácora](docs/04-BITACORA.md) | Acuerdos, asuntos pendientes y siguiente decisión |
| [05 · Guion del informe](docs/05-INFORME.md) | Distribución de las seis páginas y comparación de tecnologías |
| [06 · Contrato REST](docs/06-CONTRATO-REST.md) | Operaciones, permisos, validación y pruebas con Supabase |
| [07 · Ciclo de una actividad](docs/07-FLUJO-EVENTOS.md) | Cupos, lista, ofertas, asistencia y horario de ejemplo |
| [08 · Plan de desarrollo](docs/08-PLAN-DESARROLLO.md) | Seis hitos, pantallas y criterios de cierre |
| [Instrucciones de trabajo](AGENTS.md) | Reglas para la futura sesión del agente |

## Evidencias de entrega

Las capturas de interfaz de [H01](docs/evidencias/h01/) y [H02](docs/evidencias/h02/) son de Android; no acreditan iOS ni teléfono físico. Para H03, el usuario principal confirmó GPS y lectura óptica QR en Android/iOS, y revocación/restauración de Cámara en iOS. La consulta de backend no identifica plataforma; no se escaneó QR en la última prueba de permisos. No se retuvieron direcciones ni capturas físicas, ni se acredita entrega de correo externo. El informe formal de seis páginas es independiente.
