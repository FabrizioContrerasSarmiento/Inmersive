# Shrek: Las páginas perdidas

Experiencia transmedia académica · Programación III, UMAI. Next.js App Router, Three.js directo, React, GSAP y Firebase.

El Libro de los Cuentos perdió tres páginas: la persona visitante debe recuperarlas mediante un mapa encantado para restaurar o reescribir el final del relato.

## Recorrido

```text
Libro → Prólogo → Mapa → Pantano → Duloc → Castillo del Dragón → Final
                    ↕                cada pista abre el siguiente destino
                 Colección
```

| Ruta | Escena e interacción |
| --- | --- |
| `/` | Libro procedural: tocar/raycast o «Abrir el libro»; después aparece el marcador al prólogo. |
| `/prologo` | Tres páginas, con rueda, gesto, flechas, Page Up/Down y botones accesibles. |
| `/mapa` | Atlas de pergamino, caminos SVG animados, sellos y un índice accesible de destinos. |
| `/archivo/pantano` | Agua oscura y raíces. Cada toque abre una de las ocho capas y revela una palabra; sólo la última recupera **Cebolla encantada**. |
| `/archivo/duloc` | Plaza de piedra y estandartes. Pulsar **Sol → Corona → Llave** recupera **Pergamino real**. Un error reinicia la secuencia. |
| `/archivo/castillo` | Altar, antorchas y espejo ornamentado. Girar de −30° a **20°** alinea el haz y recupera **Fragmento del espejo mágico**. |
| `/coleccion` | Hojas recuperadas, recuerdos y reinicio del viaje en «Notas al margen». |
| `/final` | Epílogo bloqueado hasta reunir las tres páginas. |

Los capítulos posteriores muestran una zona sellada al entrar por URL sin las pistas anteriores. Los puzzles son narrativos: el progreso local puede ser editado desde las herramientas del navegador y no constituye una barrera de seguridad.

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

## Cómo probar desde cero

1. Abrir una ventana privada, o ir a Colección → Notas al margen → Borrar las huellas del viaje.
2. En la portada, comprobar que todavía no hay enlace al prólogo. Activar sonido si se desea; abrir el libro tocándolo o con el botón.
3. Recorrer el prólogo usando sus botones, la rueda o flechas del teclado. En la tercera hoja, desplegar el mapa.
4. Verificar que sólo Pantano está disponible. Entrar por URL a Duloc o Castillo debe mostrar el sello.
5. Tocar la cebolla o pulsar «Abrir capa» ocho veces. Ver una capa y una palabra nuevas con cada gesto. El primer sello aparece sólo al completar las ocho; regresar al mapa.
6. En Duloc, probar primero una secuencia incorrecta. Resolver Sol → Corona → Llave, tanto con los relieves 3D como con los botones.
7. En el castillo, usar cinco pasos a la derecha desde −30°. También se puede tocar el espejo para avanzar o arrastrarlo hacia ambos lados.
8. Comprobar las tres páginas en Colección, recargar para verificar persistencia y abrir el final.
9. Repetir en móvil y sólo con teclado. Emular `prefers-reduced-motion: reduce`: sin levitación, partículas animadas, cursor, vuelo de recompensa ni transiciones deslizantes.
10. Visitar una URL inexistente para ver la página narrativa 404.

## Arquitectura y decisiones

- `BookScene.js`: conserva la geometría y apertura del libro, con rótulos HTML reales en las fuentes del cuento.
- `ChapterScene.js`: ciclo de vida Three.js, raycasting, resize, RAF limitado a unos 30 fps y pausa al ocultar la pestaña. En movimiento reducido sólo renderiza cuando cambia algo.
- `lib/chapterWorlds.js`: tres constructores independientes de escenario, geometría, iluminación, shaders y partículas. No contiene el artefacto genérico anterior.
- `ChapterInteraction.js`: estado React de cada puzzle. La pista se guarda al resolverlo, antes de la celebración, para no perderla al navegar.
- `NarrativeRuntime.js`, `StoryCursor.js`, `RewardFeedback.js`: cortina de tres paneles, cursor contextual, magnetismo suave y vuelo de páginas. GSAP se limpia al desmontar y respeta movimiento reducido.
- Las transiciones usan la misma cortina con lenguaje propio: hoja del libro, niebla/agua del pantano, decreto de Duloc y reflejo del castillo. Cada pista se guarda al resolver el puzzle; después su hoja vuela hacia los sellos.
- `Prologue.js` y `RealmMap.js`: lectura progresiva y navegación por el atlas.
- `lib/storyAudio.js`: un único motor Web Audio procedural. Empieza silenciado y sólo crea el contexto tras pulsar «Activar sonido». Incluye ambiente independiente para Pantano, Duloc y Castillo; tapa, papel, sello y apertura; respuestas para cada capa, símbolo y giro del espejo; viajes y recompensa. Al silenciar o esconder la pestaña se detienen las fuentes activas.
- `hooks/useProgress.js`, `lib/firebase.js` y `AuthPanel.js`: integración existente conservada. También se conserva la clave histórica de localStorage para no perder partidas.
- `app/loading.js`, `error.js` y `not-found.js`: estados de ruta con el mismo lenguaje narrativo.

Todos los objetos se construyen con Three.js directo, sin React Three Fiber ni modelos externos. Los renderers limitan el pixel ratio a 2 y a 1,8 millones de píxeles por cuadro; liberan RAF, listeners, geometrías, materiales, texturas y contexto WebGL. Si WebGL falla, los controles HTML permiten completar el relato.

Se estudió el clone de Resn como referencia de patrones generales de respuesta al puntero, continuidad entre escenas y estados de audio. No se incorporó su código, estructura, estilo ni recursos.

Más detalle en [GUIA-THREEJS.md](./GUIA-THREEJS.md).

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

## Modelo de datos inicial

```js
// progress/{uid}
{
  userId: "uid-del-usuario-anonimo",
  authProvider: "anonymous",
  clues: ["cebolla-encantada", "pergamino-real", "fragmento-espejo-magico"],
  updatedAt: serverTimestamp()
}
```

El UID se utiliza dos veces de manera intencional:

- como identificador del documento `progress/{uid}`;
- como valor del campo `userId` para hacer visible la relación en Firestore.

Las reglas verifican que ambos valores coincidan con `request.auth.uid`. El usuario anónimo correspondiente puede consultarse en Firebase Authentication.
