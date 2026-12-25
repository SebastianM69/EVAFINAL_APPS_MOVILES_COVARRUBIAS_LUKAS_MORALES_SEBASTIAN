# 05 · Guion del informe de seis páginas

> **Estado tras H06.05.** Este guion previo se conserva como referencia complementaria, no como el README definitivo. El equipo decidió que `README.md` sea el documento académico principal; esa decisión no se atribuye al docente. `docs/01-REQUISITOS-RUBRICA.md` conserva la exigencia de informe Word/PDF de seis páginas y no consta autorización docente para omitirlo. Confirmar ese punto formal si la pauta original lo exige además del README.


**Documento de trabajo.** El archivo final se redactará con el código, las capturas y las mediciones del proyecto. El informe debe poder leerse sin recorrer el repositorio. Reservar los registros extensos para los enlaces del README.

## Distribución propuesta

| Página | Contenido | Evidencia prioritaria |
|---:|---|---|
| 1 | Portada | Logo oficial, asignatura, título de la app, docente e integrantes confirmados. |
| 2 | Problema y funcionamiento del framework | R1 y R2. Diagrama de un cambio de sala. React, React Native, Expo y componentes. Ejemplo de composición y de estado compartido con una referencia al código. |
| 3 | Comparación y decisión tecnológica | R2 y R3. Tabla breve con criterios comunes. Explicar la alternativa autorizada a Ionic y Capacitor mediante el cambio de sala y la reutilización de permisos de EVA3. Ejemplo de un hook y sus límites. |
| 4 | Diseño y experiencia | R4, R5 y R6. Dos capturas anotadas, una tarea de usabilidad, un problema observado, la mejora y su verificación con accesibilidad. |
| 5 | Periféricos y API REST | R7 y R8. Asistencia por QR o lista, permisos de cámara y GPS, CRUD autenticado y rechazo de una edición ajena. Como evidencia adicional, el flujo de oferta con límite de tiempo. |
| 6 | Optimización, pruebas y límites | R9 y cierre. Tabla antes y después, resultados diferenciados por entorno, seguridad, accesibilidad, límites conocidos, fuentes y enlace al repositorio. |

Aplicar Arial 12, interlineado 1,15, párrafos justificados y páginas numeradas. Verificar el PDF o Word definitivo de seis páginas, la portada y los enlaces. Usar el nombre `EX_APELLIDO_NOMBRE` más la extensión. Si el equipo entrega un solo archivo grupal, verificar cómo identifica la plataforma al responsable.

## Comparación que se debe condensar en la página 3

### Una pantalla de inscripción con tres alternativas de frontend

| Criterio | React | Angular | Vue |
|---|---|---|---|
| Representación | Componentes, JSX y propiedades | Componentes y plantillas con enlaces de datos | Componentes, plantillas y propiedades reactivas |
| Interacción | El botón emite una acción y la vista se actualiza con el estado compartido | El componente procesa el evento y puede delegarlo en un servicio inyectado | El componente emite un evento y actualiza estado reactivo compartido |
| Ventaja para este caso | El equipo ya dispone de experiencia con los componentes y hooks de EVA3 | Formularios, enrutamiento e inyección de dependencias integrados en el ecosistema Angular | Permite expresar estados derivados y validaciones en componentes de archivo único |
| Costo para este equipo | Debemos escoger límites de estado, navegación y acceso a datos | Reescribir la capa React y adaptar sus pruebas | Rehacer los componentes y hooks existentes en el modelo de Vue |

React es una biblioteca de interfaz. React Native es el framework móvil del proyecto. El ejercicio anterior compara las tres alternativas de frontend mencionadas en la pauta. El siguiente contrasta las arquitecturas móviles.

### La misma actividad en dos arquitecturas móviles

| Criterio | React Native con Expo | Ionic React con Capacitor |
|---|---|---|
| Interfaz | Vistas nativas descritas mediante componentes React y estilos de React Native | Componentes web y estilos CSS en un contenedor nativo |
| Acceso al dispositivo | Módulos de Expo y bibliotecas nativas compatibles | Plugins de Capacitor y APIs web compatibles |
| Accesibilidad | Semántica de componentes nativos, lectores y teclado | Semántica HTML, foco y herramientas de Ionic en el entorno web |
| Ventaja para el proyecto | Continuidad con el entorno móvil, TypeScript, periféricos y pruebas de EVA3 | Ajuste literal a la pauta y aprovechamiento de tecnologías web para otras plataformas |
| Costo concreto | Hay que verificar compatibilidad nativa y explicar la sustitución académica | Hay que adaptar las vistas, los permisos y las pruebas del entorno anterior |

Comparar cómo se consultaría un evento en ambas alternativas y qué se podría compartir del cliente REST. Evitar promesas de velocidad o seguridad superiores sin medición. TypeScript y React también se pueden usar con Ionic. La diferencia que se defiende afecta a la interfaz y al acceso a las funciones del dispositivo.

## Texto breve para la defensa de la decisión

Con autorización del profesor, elegimos React Native y Expo para aprovechar el trabajo móvil de EVA3. Un ejemplo es la solicitud de ubicación del campus. Podemos conservar el manejo de permisos y adaptar el formulario para que la sala se ingrese incluso cuando el GPS no esté disponible. El cambio de sala ilustra el aporte de TypeScript y SQLite. Si falta red, la aplicación debe distinguir entre una edición local y una publicación confirmada. Para los datos compartidos elegimos Supabase y PostgreSQL. Una restricción por taller y estudiante evita duplicar inscripciones y las políticas de acceso permiten que solo el organizador habilitado modifique su actividad.

El [README](../README.md) incluye los cinco casos. Seleccionar para la página 3 los que cuenten con mejor evidencia y ajustar el tiempo verbal según los resultados obtenidos.

## Ejemplos que el informe deberá vincular al código real

- **Composición.** Una tarjeta de actividad combina título, lugar, hora y control de inscripción. Mostrar qué recibe cada componente y cómo se reutiliza en dos listas.
- **Flujo unidireccional.** La ficha recibe el estado de inscripción y emite una acción. Una única fuente actualiza agenda y detalle. Examinar también el rechazo de la operación.
- **Hook personalizado.** Al abrir la ficha, el hook carga el evento, permite actualizar los datos y gestiona errores. Probar que una respuesta tardía de la ficha anterior no sobrescriba la que está en pantalla.
- **Separación por capas.** El repositorio de eventos y la cola de operaciones pendientes son decisiones de la aplicación. Explicar su relación con React sin atribuirlos al framework.

## Fuentes oficiales

[React](https://react.dev/learn) · [Pensar en React](https://react.dev/learn/thinking-in-react) · [Hooks propios](https://react.dev/learn/reusing-logic-with-custom-hooks) · [Angular](https://angular.dev/overview) · [Vue](https://vuejs.org/guide/introduction.html) · [Componentes de React Native](https://reactnative.dev/docs/intro-react-native-components) · [Ionic React](https://ionicframework.com/docs/react/overview) · [Capacitor](https://capacitorjs.com/docs).

La [matriz de la evaluación](01-REQUISITOS-RUBRICA.md) y el [plan de pruebas](03-PLAN-PRUEBAS.md) permiten verificar el contenido antes de maquetar.
