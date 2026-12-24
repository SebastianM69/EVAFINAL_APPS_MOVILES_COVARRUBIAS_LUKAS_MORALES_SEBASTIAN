# 07 · Ciclo de una actividad universitaria

**Objetivo.** Que el organizador pueda publicar y gestionar un taller y que la persona inscrita sepa siempre si tiene una reserva, dónde debe presentarse y si su asistencia quedó registrada.

**Alcance comprobado.** H02 cubre reservas, fila y correo local. H03 añade QR personal, lista y control de asistencia, además de sugerencia GPS opcional con alternativa manual; está cerrado con límites en `main` (`879a42e`) y aceptación principal 100%. H04 está autorizado; P09/P10 se verificaron en Android/AVD contra un stack REST sintético y aislado. El bundle iOS y el prebuild/autolinking config pasaron, pero iOS no se compiló ni ejecutó por falta de Xcode/dispositivo Apple. Véanse las [pruebas y límites de H03](03-PLAN-PRUEBAS.md#h03-asistencia-y-periféricos), la [evidencia H04](evidencias/h04/p09-p10.txt) y el [sondeo iOS](evidencias/h04/ios-export.txt).

**Decisiones del equipo.** Aforo obligatorio y limitado. Lista de espera por orden de ingreso. La primera persona en espera recibe un aviso en la app y por correo. Tiene hasta una hora para aceptar. Inscripciones y retiros cierran 30 minutos antes de comenzar. En ese momento se abre la asistencia y se mantiene hasta el término. El titular escanea el QR de cada persona o la marca en la lista. Los organizadores pueden inscribirse en actividades de otros con la misma cuenta.

Las reglas complementarias de campos, edición y manejo de errores son criterios de diseño propuestos para implementar estas decisiones.

El ciclo distingue tres hechos. Publicar hace visible una actividad. Inscribirse ocupa un cupo. Registrar asistencia deja constancia de la presencia de una persona inscrita. La pantalla muestra cada estado por separado.

## 1. Alta, publicación y edición

Un organizador abre **Mis eventos** y pulsa **Crear actividad**. Con el título ya puede usar **Guardar borrador** sin desplazarse hasta el final. Para publicar, completa la información general, la ubicación, la programación y el aforo. **Revisar publicación** muestra el resumen sin enviar nada. Desde ahí puede **Volver a editar** o **Confirmar publicación**. En una actividad publicada solo corresponde **Revisar cambios** y **Guardar cambios**.

El calendario y el reloj usan la hora de Santiago. El término sugiere una hora después del inicio si todavía está vacío. **Listo** aplica la selección y **Cancelar** mantiene el valor anterior. El aforo se puede escribir o ajustar de un cupo en uno. Al guardar o revisar, la app lleva al primer campo con error. Para publicar se exige un número entero de cupos mayor que cero. Si se intenta salir con cambios sin guardar, se puede seguir editando o descartarlos.

| Dato | Guardar borrador | Publicar |
|---|---|---|
| Título | Texto no vacío | Obligatorio, sin espacios sobrantes |
| Tipo de actividad | Opcional | Taller, charla u otra actividad universitaria |
| Descripción | Opcional | Breve explicación del objetivo y a quién se dirige |
| Inicio y término | Opcionales. Validar el orden si están ambos | Ambos obligatorios. El cierre de inscripciones todavía debe estar en el futuro y el término debe ser posterior al inicio |
| Zona horaria | Valor inicial de la aplicación | Guardar la zona además de los instantes. Zona inicial sugerida para el campus de ejemplo, `America/Santiago` |
| Sede y lugar | Opcionales | Sede y ubicación concreta. GPS puede sugerir texto aproximado; ambos campos siguen editables y funcionan manualmente |
| Coordenadas | No se guardan | La sugerencia GPS solo completa sede/lugar; revisar y corregir el texto antes de publicar |
| Aforo | Opcional. Si se indica, debe ser un entero positivo | Obligatorio. Entero mayor que cero, sin opción ilimitada |
| Identidad, propietario y versión | Asignación automática | No editables por el formulario. El servicio valida al titular y su habilitación |

El nombre del organizador se obtiene de su perfil. El servidor controla identidad, permisos y hora. Las pantallas presentan fechas en formato local, con hora de 24 horas. Se marcan los campos inválidos junto a su etiqueta y se conserva el resto del formulario.

## 2. Estados y acciones

El estado guardado distingue `borrador`, `publicado` y `cancelado`. En una actividad publicada, la app muestra **Próximo**, **En curso** o **Finalizado** según el reloj de referencia. Así, un evento termina aunque nadie abra la app. La etiqueta **Sin cupos** describe disponibilidad y **Pendiente de envío** describe conectividad.

| Situación | Visibilidad | Acciones del organizador titular |
|---|---|---|
| Borrador | Solo el titular | Completar, editar, publicar o eliminar con confirmación |
| Publicado con inscripciones abiertas | Catálogo y agendas de las personas inscritas | Editar, consultar inscritos o cancelar con motivo |
| Control abierto, desde 30 minutos antes del inicio y antes del término | Ficha, agenda y gestión | Controlar asistencia o cancelar con motivo. Conservar inscripciones y datos |
| Finalizado, desde el término | Historial personal y del organizador | Consultar el resultado |
| Cancelado | Se retira del catálogo activo. Queda visible para titular e inscritos | Consultar el motivo y las inscripciones conservadas |

**Reglas recomendadas de cierre.** No volver de publicado a borrador. Eliminar físicamente solo borradores propios. Al cancelar una actividad publicada, conservar su historial y desactivar nuevas inscripciones y asistencia. Permitir ajustes de fecha, sala o cupos mientras las inscripciones estén abiertas y siempre que el nuevo cierre siga en el futuro. Mantener las inscripciones, informar del cambio al actualizar y permitir el retiro antes del cierre vigente. Una vez abierto el control, bloquear la edición del evento. Permitir cancelar con motivo antes del término y preservar las marcas anteriores para revisión.

Una actualización con una versión antigua debe conservar el formulario y ofrecer recargar la ficha o revisar las diferencias. No sobrescribir automáticamente la edición más reciente.

## 3. Inscripción y lista de espera

**Acuerdos.** Todas las actividades tienen cupos limitados y lista de espera. Una cuenta organizadora también puede inscribirse en actividades ajenas. El titular nunca ocupa un cupo de su propio evento. La oferta de un cupo exige aceptación explícita.

| Estado personal | Qué ve la persona | ¿Ocupa un cupo? | ¿Tiene QR válido? |
|---|---|---|---|
| Sin inscripción | Inscribirme o Unirme a la lista de espera | No | No |
| En espera | Lugar en la fila, hora de cierre y acción para salir | No | No |
| Oferta pendiente | Cupo disponible, hora exacta de vencimiento, Aceptar y Rechazar | Sí, reservada temporalmente | No |
| Confirmada | Ver mi QR y, antes del cierre, Retirarme | Sí | Sí, sujeto al horario de control |
| Retirada, oferta rechazada o vencida | Resultado y posibilidad de volver a solicitar si sigue abierto | No | No |
| Lista cerrada sin cupo | Mensaje «Las inscripciones cerraron sin un cupo confirmado» | No | No |
| Actividad cancelada | Motivo, sin posibilidad de aceptar ni asistir | No | No |

### Cómo se obtiene un cupo

```mermaid
flowchart TD
    A["Solicitud antes del cierre"] --> B{"¿Hay un cupo libre y nadie esperando?"}
    B -->|Sí| C["Inscripción confirmada"]
    B -->|No| D["Entrar a la lista si la persona acepta"]
    D --> E["Esperar turno y una vacante"]
    E --> F["Oferta en la app y por correo"]
    F -->|Acepta a tiempo| C
    F -->|Rechaza o vence| G["Liberar la reserva"]
    C -->|Se retira a tiempo| G
    G -->|Queda tiempo y hay fila| E
    C -->|Durante el control| H["Asistencia por QR o lista"]
```

El retorno a la fila representa el turno de la siguiente persona. Al cierre se extingue toda oferta sin confirmar y termina la asignación.

### Reglas de la fila

1. Si hay un cupo libre y nadie está esperando, confirmar la inscripción. Con aforo completo ofrecer la opción de unirse a la fila. Si se agota el último cupo mientras la persona confirma, explicar el cambio y pedir que elija si desea entrar a la lista.
2. Ordenar por turno de ingreso asignado en la base de datos. Al liberarse un cupo, reservarlo para el primer turno activo. Si se liberan dos, ofrecer uno a cada uno de los dos primeros. Quien tenga una oferta pendiente deja de contar como persona en espera.
3. La oferta vence al cumplirse **una hora** desde su emisión o al cierre de inscripciones, lo que ocurra primero. El plazo empieza cuando el servidor emite la oferta. Abrir la app más tarde no reinicia el reloj. Mostrar la hora exacta y el tiempo restante.
4. Aceptar confirma el cupo reservado y habilita el QR. Rechazar o dejar vencer libera la reserva para el siguiente turno. Antes del cierre, quien se retiró, rechazó o perdió una oferta puede volver a solicitar con un turno nuevo, sin recuperar su prioridad anterior.
5. Una reducción de aforo no puede dejar fuera reservas confirmadas ni ofertas vigentes. Al aumentar cupos se atiende primero la fila. Si se mueve la hora de inicio, recalcular el cierre y acortar cualquier oferta que ahora lo exceda, sin prolongar ofertas anteriores.
6. El cierre detiene nuevas inscripciones, retiros, ofertas y aceptaciones. Justo al vencer se pierde la oferta. Una respuesta recibida a la hora límite es tardía. Las solicitudes sin confirmar se muestran como cerradas. Al cancelar el evento se invalidan todas las ofertas y los QR sin promover a nadie.

**Control del aforo.** La suma de las inscripciones confirmadas y las ofertas vigentes nunca supera el aforo. Los presentes forman parte del grupo confirmado. La lista de espera, por sí sola, no reserva cupos.

### Avisos por dos canales

- **Aplicación.** Al abrir, volver a primer plano o actualizar Mi agenda, consultar la oferta vigente. Destacarla al principio con título, hora límite y las acciones Aceptar y Rechazar. Actualizar al vencer una oferta que esté visible.
- **Correo electrónico.** Al emitir la oferta, dejar un mensaje pendiente en el servidor para el correo de la cuenta. Indicar la actividad, la fecha, la hora límite y cómo responder en la app. Abrir el correo no confirma el cupo. La respuesta efectiva requiere una sesión de la cuenta destinataria.
- **Fallos.** Si se retrasa el mensaje, la oferta conserva su vencimiento original. Reintentar solo mientras siga vigente. Al abrir una oferta antigua consultar su estado actual y explicar si venció, fue contestada o se canceló la actividad. Aviso por correo y recordatorio local son funciones diferentes.

**Ejemplo de correo para una oferta.**

> **Hay un cupo disponible en Introducción a Git**
>
> El taller se realizará el 15 de marzo a las 18:00 en la sala B-204. Para confirmar tu inscripción, abre la app, entra a Mi agenda y acepta el cupo antes de las 17:30 del 15 de marzo, hora de Santiago. Si no puedes asistir, puedes rechazarlo para que otra persona lo aproveche.

## 4. Horario y asistencia

El servicio calcula el cierre como inicio menos 30 minutos. La decisión de aceptar una solicitud se toma con la hora del servidor tras comprobar la disponibilidad. Los controles de la app reflejan esa regla y no pueden ampliarla.

| Ejemplo de taller de 18:00 a 19:30 | Acciones admitidas |
|---|---|
| Antes de las 17:30 | Inscribirse, retirarse, responder una oferta vigente o salir de la espera. Aún no se registra asistencia |
| Desde las 17:30 y antes de las 18:00 | Inscripciones cerradas. Se habilita el control de asistencia |
| Desde las 18:00 y antes de las 19:30 | Taller en curso. Se puede seguir marcando asistencia |
| A las 19:30 y después | Finalizado. Se consulta el resultado y se impiden nuevas marcas |

**Recorrido de control.** El titular habilitado abre **Mis eventos → Asistencia**, selecciona el taller y escanea el QR que la persona presenta desde **Mi agenda**. La app identifica el registro, muestra el nombre mínimo necesario y confirma el resultado del servidor. Si la persona no tiene teléfono o la cámara está bloqueada, el titular la busca entre las inscripciones confirmadas y pulsa **Marcar presente** con confirmación.

- El QR contiene una referencia opaca asociada a la inscripción vigente. Se excluyen correo, RUT, nombre y credenciales de sesión. El servidor comprueba organizador, evento, inscripción, horario y validez en cada lectura.
- La vía manual usa los mismos controles que el QR. La asistencia se registra una sola vez con fecha, organizador y método. Repetir una lectura o combinar escaneo y acción manual devuelve «Asistencia ya registrada» y conserva la marca inicial.
- Si la actividad se cancela, la inscripción se retira o la persona vuelve a inscribirse, una referencia anterior pierde validez. El QR de otro evento y las inscripciones en espera se rechazan.
- Al finalizar, distinguir las personas confirmadas presentes de las confirmadas sin registro de asistencia. Excluir a quienes quedaron en espera. Una actividad cancelada no genera ausencias.

## 5. Qué ocurre sin conexión

La agenda ya descargada se puede consultar con su fecha de actualización. El organizador puede guardar un evento nuevo o una edición local. Al reconectar se valida de nuevo su permiso y la versión del evento antes de enviar. Los cambios pendientes deben distinguirse del contenido publicado.

Como criterio de diseño, solicitar conexión para operaciones que prometan un cupo, cambien la lista, cancelen la actividad o acrediten presencia. Ante un corte posterior al envío, consultar el resultado por identificador de operación y recuperar el estado antes de reintentar. Un borrador local no reserva cupos. Si la app pierde la red al aceptar una oferta, no anunciar éxito hasta comprobar la respuesta del servicio.

## 6. Caso de aceptación con datos de prueba

Taller con dos cupos, inicio a las 18:00 y fin a las 19:30, en horario de Santiago. Se simula el reloj en pruebas aisladas. Las horas pertenecen al mismo día.

| Hora | Acción | Resultado después de la acción |
|---|---|---|
| 14:00 | Ana y Bruno se inscriben | 2 confirmadas, 0 disponibles |
| 14:05 | Carla y Diego se unen a la lista, en ese orden | Carla queda primera y Diego segundo |
| 16:10 | Bruno se retira | Carla recibe oferta en la app y por correo hasta las 17:10. Quedan 1 inscripción confirmada y 1 cupo reservado |
| 17:10 | Carla no respondió a tiempo | Su oferta vence. El servidor ofrece el cupo a Diego, con límite a las 17:30 |
| 17:15 | Diego acepta y vuelve a pulsar Aceptar | Quedan 2 confirmadas. Diego obtiene una sola inscripción y un QR válido |
| 17:30 | Carla intenta inscribirse y Ana intenta retirarse | Ambas operaciones se rechazan por cierre. Comienza la asistencia |
| 17:33 | El organizador escanea dos veces el QR de Ana | Se conserva una sola marca de asistencia |
| 18:05 | Diego se presenta sin teléfono | El organizador lo marca en la lista. Hay 2 presentes |
| 19:30 | El organizador intenta otra marca | El control está cerrado. El historial conserva el resultado |

La hora límite de Diego es fija aunque el proceso de revisión detecte el vencimiento de Carla con algunos segundos de retraso. El taller anterior utiliza nombres y datos ficticios. En la prueba de correo se emplearán buzones locales.

## 7. Qué se implementa primero

H01 implementa acceso y CRUD de eventos, incluyendo los campos, los horarios, la propiedad, el máximo de cupos, la eliminación y la cancelación. H02 incorpora las reservas y el correo. H03 incorpora el control de asistencia y la sugerencia GPS opcional con edición manual. El [plan de desarrollo](08-PLAN-DESARROLLO.md) separa el resto del trabajo y las verificaciones.
