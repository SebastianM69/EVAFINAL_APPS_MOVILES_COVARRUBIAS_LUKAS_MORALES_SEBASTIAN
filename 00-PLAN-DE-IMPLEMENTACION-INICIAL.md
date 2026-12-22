# 00 · Plan de implementación inicial

## Cómo iniciar

Descomprime el paquete en la carpeta nueva del examen, abre esa carpeta en tu entorno de desarrollo y envía el texto del bloque siguiente. Mantén juntos este documento, `AGENTS.md`, `README.md` y `docs/`. Usar una carpeta distinta de EVA3.

```text
Lee AGENTS.md y 00-PLAN-DE-IMPLEMENTACION-INICIAL.md desde la raíz. Ejecuta el hito H01 completo
siguiendo el contrato, las decisiones y las pruebas de docs/. Trabaja en esta carpeta
y en el entorno local de pruebas. Conserva la documentación y cualquier trabajo previo.
Implementa, ejecuta las comprobaciones, corrige los fallos y entrega evidencia del
resultado. Detente al cierre de H01 para que revisemos la primera versión.
```

## H01 · Acceso y gestión de un taller

**Resultado esperado.** Abrir una app móvil nueva, iniciar sesión con una cuenta organizadora, crear un borrador, editar la sala, eliminarlo y publicar otro taller. Al cambiar de cuenta, una estudiante puede consultar la publicación. Una petición directa de la estudiante para modificarla deja intactos los datos.

### 1. Preparar la base

- Identifica la raíz, archivos preexistentes, rama, último commit y estado de Git si existe. Examina las herramientas disponibles para Node, npm, Expo, Supabase, contenedores y dispositivos. Informa brevemente y continúa con lo ejecutable.
- Usa TypeScript estricto, React Native, Expo Router y npm. Verifica compatibilidad del SDK y las versiones antes de fijarlas. Guarda el archivo de bloqueo. Si el generador necesita una carpeta vacía, genera en una temporal y combina únicamente los archivos necesarios. Conserva los documentos sin sobrescribir su contenido al crear el proyecto y evita anidar otro repositorio.
- Mantén en la raíz el proyecto móvil y las carpetas `src/`, `supabase/` y `docs/`. Separa rutas, componentes, lógica de eventos y cliente de datos. Usa la estructura más pequeña que permita probar las reglas sin abrir una pantalla.
- Usa «Agenda universitaria» como nombre de trabajo. Prepara un ejemplo de configuración sin secretos. Usa Supabase local para los datos de prueba. Documenta cómo se conecta el dispositivo o emulador elegido al servicio. Las credenciales de administración se quedan fuera de la app, del repositorio y de los informes.

### 2. Demostrar el contrato antes de ampliar la interfaz

- Crea migraciones repetibles para perfiles, permisos y eventos. Revisa el [contrato REST](docs/06-CONTRATO-REST.md) y las [reglas funcionales](docs/07-FLUJO-EVENTOS.md). Aplica los controles en PostgreSQL y en la interfaz.
- Prepara dos organizadores y una estudiante con datos sintéticos. Deja instrucciones para habilitar y revocar organizadores en el entorno de prueba. El registro ordinario comienza como estudiante. Ninguna persona puede concederse permisos desde su perfil.
- Prueba el alta, consulta, edición y eliminación de un borrador con la API REST de Supabase. Publica un segundo taller. Verifica que ni el otro organizador ni la estudiante puedan modificarlo y que una sesión anónima no gestione eventos. Usa sesiones ordinarias para las pruebas de autorización.

### 3. Entregar un recorrido operativo

- Implementa registro, acceso, cierre de sesión, lista, detalle, formulario reutilizable para crear y editar, publicación, eliminación de borrador y cancelación con confirmación. Reutiliza la misma ficha para todos los perfiles. Presenta únicamente las acciones habilitadas.
- Usa datos reales del entorno local de Supabase para la demostración. Los dobles de prueba pertenecen a las pruebas. Si el entorno impide una integración, documenta el bloqueo y completa lo independiente sin declarar aprobada la integración.
- Para publicar, exige título, tipo, descripción, sede y lugar, fechas válidas con cierre todavía futuro y aforo entero positivo. Los borradores admiten campos incompletos. Incluye etiquetas accesibles, errores junto al campo correspondiente, estados de carga y vacío, protección contra el doble toque y recuperación de errores. Mantén los datos del formulario si falla un guardado. Evita controles inactivos de módulos futuros.

### 4. Comprobar y cerrar el hito

| Comprobación | Evidencia esperada |
|---|---|
| Instalación y herramientas | Comandos repetibles, versiones instaladas y resultado de comprobaciones de dependencias, tipos y estilo |
| Lógica e interfaz | Jest y React Native Testing Library para validación temporal, rol, formulario, estado de envío y mensajes |
| Base y API | Pruebas de políticas y peticiones autenticadas que comprueben los registros antes y después. Incluir una edición con versión antigua |
| Aplicación | Compilación y recorrido observado en al menos un dispositivo o emulador disponible. Registrar por separado cada plataforma y sus límites |
| Documentación | README con arranque comprobado, bitácora H01, archivos modificados, resultados por caso y evidencia sin credenciales |

Registrar cobertura inicial de P01, P03, P07, P10, P11 y P15. Si un caso incluye funciones de hitos posteriores, indicar qué parte se comprobó. Corregir fallos reproducibles y volver a ejecutar las pruebas afectadas antes de cerrar. No sustituir datos faltantes por resultados inventados.

**Límite del primer encargo.** Reservar inscripción, control transaccional de cupos, correo, asistencia, sincronización offline completa, calendario, premium y mediciones de rendimiento para los hitos siguientes. Mantener su compatibilidad en el diseño. No desplegar servicios, publicar en GitHub ni modificar EVA3. Entregar el resultado local y detenerse tras H01.

## Referencias de instalación

[Crear un proyecto Expo](https://docs.expo.dev/get-started/create-a-project/) · [Usar Supabase con Expo](https://docs.expo.dev/guides/using-supabase/) · [Entorno local de Supabase](https://supabase.com/docs/guides/local-development) · [Pruebas de la base](https://supabase.com/docs/guides/database/testing).
