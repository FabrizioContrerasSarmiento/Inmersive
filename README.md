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
