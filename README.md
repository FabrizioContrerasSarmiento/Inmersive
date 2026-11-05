# Shrek: Las páginas perdidas

Experiencia transmedia académica · Programación III, UMAI. Next.js App Router, Three.js directo, React, GSAP y Firebase.

El Libro de los Cuentos perdió tres páginas: la persona visitante debe recuperarlas mediante un mapa encantado para restaurar o reescribir el final del relato.

## Ampliación actual: siete niveles

Esta entrega implementa **arquitectura compartida + Nivel 1**, según la opción por etapas del pedido. Los otros seis están configurados y sellados hasta implementar sus mecánicas completas. No se hicieron commit ni push automáticos.

[Alcance, arquitectura, verificación y plan de continuación](docs/SIETE-NIVELES.md).

```text
Libro → Prólogo → Mapa → Luciérnagas → Capas → Bosque → Guardias → Código → Torre → Espejo → Epílogo
                         implementado  └──────────── pendientes ────────────────────┘
```

El mapa conserva su imagen original y define siete zonas en `data/levels.js`. Sólo abre el nivel actual e implementado. La experiencia conserva las tres pistas, obtenidas en los niveles 2, 5 y 7. Las partidas antiguas se migran sin perder objetos legítimos.

## Instalación y validación

Requiere Node.js 20.9 o posterior compatible con Next.js 16.

```bash
npm ci
npm run dev
npm run lint
npm run build
npm run start
```

`next/font/google` necesita acceso a `fonts.googleapis.com` y `fonts.gstatic.com` durante la compilación. Después las fuentes se sirven desde la propia aplicación; no hay enlaces CDN en el navegador. Si el entorno bloquea esos dominios, habilitarlos en su configuración de red. No desactivar TLS ni sustituir las fuentes en el código.

## Cómo probar esta entrega

1. Abrir una ventana privada y entrar a `/mapa`: sólo Luciérnagas está disponible.
2. Intentar `/archivo/pantano`, `/archivo/duloc`, `/archivo/castillo` o `/final`: se regresa al mapa.
3. Entrar a Luciérnagas y alzar la linterna. Explorar con mouse, dedo o Tab/flechas. Enter elige una marca revelada.
4. Probar errores: las velas disminuyen; tres errores repiten sólo la vigilia actual.
5. Completar cinco marcas por vigilia. Recargar tras la primera comprueba el checkpoint.
6. Completar las tres: se guarda el rastro de la cebolla y el mapa anuncia la continuación pendiente.
7. Activar narrador explícitamente, silenciar sonido y comprobar subtítulos. No se solicitan voces externas inexistentes.
8. Probar móvil, paisaje, teclado y movimiento reducido.

Pruebas de lógica:

```bash
node --test tests/level-progress.test.mjs
```

El libro 3D, las ilustraciones, los tres constructores Three.js, el epílogo, fuentes,
cursor y autenticación se conservan. Ver el documento de ampliación para el nuevo
formato de progreso y la lista de niveles pendientes.

## Identidad y créditos

Uncial Antiqua: títulos, libro y palabras mágicas. IM Fell English: relato y pergamino. Marcellus SC: controles y sellos. Se cargan mediante `next/font/google`. Pergamino, verde pantano, cuero oscuro, dorado y rojo apagado vinculan las escenas.

Inspirado en el universo de Shrek, de DreamWorks Animation, con finalidad académica. Geometrías, texturas procedurales, sonidos e interfaz propios. No se utilizan imágenes, audio ni modelos extraídos de la película.

## Declaración de uso de inteligencia artificial — TP6: “Shrek: Las páginas perdidas”

Para desarrollar este proyecto utilicé herramientas de inteligencia artificial generativa en distintas etapas: la búsqueda y organización de ideas, la construcción de la narrativa, la generación de imágenes, la programación y la resolución de problemas técnicos. Las herramientas utilizadas fueron ChatGPT, la generación de imágenes integrada en ChatGPT y Codex con modelos como Astra para trabajar sobre el código.

Al principio, usé la IA para explorar cómo transformar la temática de Shrek en una experiencia web interactiva. A través de distintas conversaciones fui definiendo el concepto de un libro con páginas perdidas, un mapa con lugares para recorrer y desafíos conectados con la historia. Las propuestas se revisaron y modificaron según mis decisiones, las pruebas del proyecto y las devoluciones del docente.

En la parte narrativa, la IA colaboró con la elaboración del conflicto central: alguien está alterando el cuento para presentar a Shrek como el villano y convertir a Farquaad en el héroe. También ayudó a redactar los relatos que conectan los siete niveles y a organizar las revelaciones para que la historia avance durante el recorrido. Estos textos se fueron ajustando para relacionar las acciones del jugador con las páginas recuperadas, los personajes y el desenlace.

Para la parte visual, utilicé generación de imágenes para crear ilustraciones del cuento, escenarios y páginas narrativas. Trabajé mediante prompts que indicaban la composición, los personajes, los colores, la ubicación del texto y los espacios que debían quedar disponibles para incorporar elementos interactivos. Realicé varias iteraciones para corregir resultados, mantener una estética coherente y mejorar la legibilidad. Las siete páginas narrativas corresponden a las luciérnagas, la aguja y la cebolla, el bosque, los guardias de Duloc, el código real, la torre del dragón y el espejo final.

En programación, la participación de la IA incluyó tanto explicaciones y sugerencias como la generación y modificación de partes del código. Utilicé Codex para trabajar sobre componentes, navegación, estados, mecánicas, animaciones y presentación visual. También recurrí a estas herramientas para plantear mejoras en las transiciones, la integración de modelos 3D, el audio, el progreso y la persistencia con Firebase. Se realizaron consultas sobre errores, ejecución local, variables de entorno, Git, GitHub y publicación del proyecto.

La IA también intervino en la exploración de alternativas para los juegos. Entre ellas, el reemplazo del desafío de las capas de cebolla por la búsqueda de una aguja en un pajar y la transformación del Bosque de los Caminos Falsos en una experiencia rítmica con teclado y controles táctiles. Otras consultas abordaron el espacio Universo Shrek, las preguntas del quiz, los fragmentos audiovisuales y las propuestas de temporización y clasificación por nivel.

Los modelos 3D descargados de Sketchfab son recursos externos, con autorías y licencias propias. Lo mismo ocurre con los fragmentos de película y otros materiales preexistentes incorporados al proyecto. Las imágenes generadas y la historia desarrollada para esta experiencia utilizan personajes y elementos del universo de Shrek; no se presentan como una creación original de esos personajes ni como una producción oficial.

Mi participación consistió en definir la dirección del proyecto, formular los pedidos, seleccionar y organizar los recursos, evaluar las propuestas, probar las interacciones y solicitar correcciones. El proceso incluyó resultados que necesitaron ajustes y decisiones que cambiaron durante el desarrollo. Esta declaración reconoce una participación amplia de la IA, tanto creativa como técnica, y distingue ese aporte de los recursos externos y de las decisiones tomadas por mí para construir la experiencia final.

## Configuración de Firebase

1. Crear un proyecto y una Web App en Firebase Console.
2. Habilitar en Authentication los proveedores **Anonymous**, **Google** y **Email/Password**.
3. Crear una base **Cloud Firestore**.
4. Copiar `.env.example` como `.env.local`.
5. Completar las variables de entorno.
6. Publicar las reglas incluidas en `firestore.rules`.
7. Reiniciar el servidor de desarrollo.

La marca al pie muestra «Memoria local» o «Memoria del reino» según el estado de guardado.

Las variables con prefijo `NEXT_PUBLIC_` forman parte del bundle del cliente. La seguridad del acceso a los datos depende de Firebase Authentication y de las reglas de Firestore.

## Colección de usuarios

La experiencia conserva la colección `users`. Cada documento utiliza el UID de Firebase Authentication como identificador:

```js
// users/{uid}
{
  userId: "uid-de-firebase-auth",
  email: "persona@example.com",
  displayName: "Nombre visible",
  photoURL: null,
  isAnonymous: false,
  authProvider: "google.com",
  createdAt: serverTimestamp(),
  lastLoginAt: serverTimestamp()
}
```

La escritura utiliza `{ merge: true }`, por lo que conserva los campos que ya existan en el documento. Para reutilizar perfiles anteriores, sus documentos deben estar identificados con el mismo UID utilizado por Firebase Authentication. Una colección `users` no crea credenciales: las cuentas también deben existir en Authentication.

Si el proyecto ya posee reglas de Firestore, los bloques de `firestore.rules` deben integrarse con las reglas existentes. Publicar el archivo completo sin revisar podría reemplazar otras reglas del proyecto.

## Modelo de progreso

El documento `progress/{uid}` conserva `userId`, `authProvider` y `updatedAt`.
Ahora incluye `schemaVersion: 2`, `completedLevels`, `checkpoints`, `resetAt` y
`startAtCover`. `clues` se deriva de los niveles completados para compatibilidad.
La única fuente React está en `ProgressProvider`; el modelo y la migración están
descritos en [SIETE-NIVELES.md](docs/SIETE-NIVELES.md).
