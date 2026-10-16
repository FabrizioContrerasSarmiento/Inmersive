# Ampliación a siete niveles — entrega 1

## Alcance real

Implementados: infraestructura compartida y **Luciérnagas del Pantano** completo, con tres vigilias de cinco marcas, señuelos, errores, pistas y checkpoints. Los niveles 2–7 están configurados y protegidos, pero **sus nuevas mecánicas no están implementadas**. Por eso `ready: false` impide entrar, incluso si un progreso migrado los sitúa como destino actual. El mapa explica que continúan en la próxima entrega. No se sustituyeron por versiones fáciles.

El libro, las cinco imágenes, las fuentes, el cursor, las rutas originales y la escena final se conservan. El epílogo existente es Three.js (`FinalScene.js`), no una imagen separada: `public/` no contenía otra ilustración final. Las partidas antiguas con los tres objetos pueden seguir entrando al epílogo y reiniciar.

No se añadieron dependencias, modelos, imágenes ni grabaciones externas. El trabajo se deja sin commit ni push, según el pedido.

## Inspección y arquitectura conservada

- App Router y `app/archivo/[chapter]`: ahora admite siete slugs. `pantano`, `duloc` y `castillo` siguen existiendo para las pruebas de sus respectivos objetos.
- `BookScene`: geometría, cuatro aperturas ilustradas, raycasting, giro de una sola hoja y controles accesibles intactos.
- `ChapterScene`: renderer Three directo, resize, raycasting, RAF, movimiento reducido y limpieza. Reutilizado como ambiente del primer nivel.
- `chapterWorlds`: agua, niebla, raíces, piedra, estandartes, cebolla y espejo existentes. Se añadió una variante de pantano exploratorio que no construye la cebolla todavía.
- `ChapterInteraction`: conservado como referencia funcional para las futuras mecánicas; ya no decide el progreso ni se monta desde el mapa.
- `NarrativeRuntime`, `storyAudio`, `StoryCursor`: mismos sonidos Web Audio, cortina y cursor. Cada destino nuevo usa el ambiente de su región.
- `useProgress`, Firebase y AuthPanel: mismo proveedor, colección `progress/{uid}`, autenticación y clave local. Sin otro almacén de progreso.

Dependencias existentes: Next 16, React 19, Three, GSAP, Firebase y ESLint. Todas se conservaron.

## Archivos compartidos

| Archivo | Responsabilidad |
| --- | --- |
| `data/levels.js` | Orden, disponibilidad, slugs, región, recompensa, intentos, fases y porcentajes de las siete zonas. `mapConfig` contiene imagen y proporción. |
| `lib/progressModel.js` | Normalización, migración, fusión, avance idempotente, checkpoints y objetos derivados. Funciones puras comprobables. |
| `hooks/useProgress.js` | Una sola instancia React, guardado local/nube, autenticación y reinicio. |
| `lib/levelSession.js` / `hooks/useLevelSession.js` | Etapas, errores, checkpoints de sesión, bloqueo de entradas rápidas y cronómetro activo. |
| `components/InteractiveParticles.js` / `lib/interactiveParticles.js` | Partículas con repulsión y retorno; linterna mouse/touch/teclado; pausa en pestaña oculta y limpieza. |
| `components/NarratorManager.js` | Subtítulos, opt-in, reproducción de grabaciones cuando existan, TTS y cancelación por ruta/silencio/visibilidad. |
| `public/audio/narrator/manifest.json` | Cuatro intervenciones por cada uno de los siete niveles; textos y destinos previstos para futuras grabaciones. |
| `components/levels/LevelFrame.js` | Inscripción, velas de intentos, susurros, instrucciones breves y recompensa integrada. |
| `components/levels/FireflyLevel.js` / `SwampGlyph.js` | Nivel 1 y sus grabados vectoriales propios. |
| `lib/fireflyPuzzle.js` | Tablero reproducible por semilla; orden, posiciones, acertijos y señuelos. |

`ready` sólo debe cambiar a `true` cuando exista el componente y pasen sus pruebas. Incorporar un registro de componentes al añadir el Nivel 2; hoy `Experience` monta exclusivamente `FireflyLevel` detrás de la validación del destino actual.

## Progreso, migración y reinicio

La clave histórica `signal-88-progress` pasa de una lista de objetos a:

```js
{
  schemaVersion: 2,
  completedLevels: ["luciernagas"],
  checkpoints: {},
  resetAt: 0,
  startAtCover: false
}
```

Sólo se acepta un prefijo continuo. Los objetos se derivan de los niveles 2, 5 y 7; no se almacenan como un segundo estado React. Firestore recibe además `clues` derivado para compatibilidad con el documento anterior. Una cebolla antigua acredita los niveles 1–2, el pergamino acredita hasta el 5, y los tres objetos acreditan hasta el 7. Un objeto aislado fuera de orden no acredita avances anteriores.

Sólo la ruta del nivel actual e implementado abre el juego. **Excepción para revisión:** Luciérnagas puede rejugarse cuando ya consta como completado, incluso tras migrar las tres pistas antiguas. La repetición no cambia el progreso. Las demás rutas anteriores, posteriores o pendientes redirigen al mapa; las zonas selladas son botones sin enlace y nunca navegan por clic/tap/Enter. Esto es control de una experiencia cliente, no una medida contra manipulación intencional de localStorage desde DevTools.

Los checkpoints guardan la **última etapa completa**, no cada toque. Recargar repite la etapa activa y conserva las anteriores. No hay estado de epílogo o destinos desbloqueados duplicado: se derivan del prefijo completado.

`resetExperience()` reemplaza el documento remoto si Firebase está configurado; después guarda localmente una historia vacía con nueva marca `resetAt` y `startAtCover: true`. La marca evita que un guardado viejo leído después resucite objetos. Se conserva un registro vacío en localStorage en lugar de eliminar la clave, precisamente para distinguir un reinicio de la ausencia de datos. Se regresa a `/prologo`, portada cerrada y spread-01, incluso tras recargar. Si falla el borrado remoto, se informa el error y no se finge un reinicio sincronizado.

## Nivel 1: criterio jugable

1. Alzar la linterna. La primera vigilia muestra cinco grabados en orden; hay tres señuelos.
2. Sostener luz sobre una raíz durante 1,15 s aparta físicamente las luciérnagas y revela su símbolo. Las marcas reveladas permanecen legibles, también para quienes usan teclado.
3. Elegir la marca correcta. Sólo cuentan elecciones reveladas; entradas rápidas se bloquean durante 650 ms. Las incorrectas apagan velas y oscurecen el entorno.
4. Tres errores redistribuyen las raíces y reinician exclusivamente la vigilia. Tras dos errores aparece una pista sutil, que también puede pedirse manualmente.
5. Las vigilias segunda y tercera sustituyen la guía de grabados por acertijos y añaden un señuelo. Orden y posiciones cambian por partida y por intento completo.
6. Cada vigilia terminada guarda checkpoint. Tras quince marcas correctas se entrega **el rastro de la cebolla**, no la cebolla misma.

Objetivo de duración: 2–4 minutos de exploración y lectura, sin esperas artificiales ni límite que excluya a lectores lentos. La duración y dificultad necesitan validación con personas que no conozcan las respuestas; la prueba automatizada del recorrido no acredita esa duración.

## Voz y audio

El audio y narrador empiezan apagados. Activar narrador es una acción explícita que habilita sonido; silenciar sonido también cancela la voz. Los subtítulos permanecen. Ninguna ruta prevista del manifiesto se solicita mientras `src` sea `null`.

TTS temporal: español, `rate: 0.88`, `pitch: 0.65`. Se prefiere una voz española masculina si el navegador la ofrece; su timbre depende del sistema operativo y **no equivale a una grabación original de ogro**. Los textos son propios. Cuando existan grabaciones originales, guardarlas en `public/audio/narrator/` y asignar `src`. Un archivo ausente vuelve a TTS; la ausencia de TTS deja subtítulos y nunca bloquea el juego.

## Plan de implementación de los niveles 2–7

Implementar y verificar cada nivel antes de habilitar el siguiente. Reutilizar sesión, narrador, partículas, checkpoints y progreso, sin alterar las ilustraciones.

| Nivel / componente previsto | Trabajo preciso | Condición para habilitar |
| --- | --- | --- |
| 2 · `OnionLayersLevel` · `/archivo/pantano` | Extraer las capas del constructor actual; manipulación con pointer capture y rotación con teclado/botones. Tres órdenes narrativos de 3, 4 y 5 piezas; capas corruptas, orientación y pistas indirectas. Volver al último montaje correcto después de tres errores. | Arrastrar y rotar con mouse/touch/teclado; las tres fases entregan una sola Cebolla. Ninguna secuencia aleatoria corta resuelve el conjunto. |
| 3 · `FalsePathsLevel` · `/archivo/bosque` | Generar caminos seguros conectados y señuelos con semilla. Tres tramos de 4, 6 y 8 pasos; mostrar la ruta por intervalos, después elegir bifurcaciones. Refugio entre tramos, luces estables equivalentes en movimiento reducido. | Todo tablero generado tiene solución; error vuelve al último refugio, no al inicio; terminar acredita el paso a Duloc. |
| 4 · `DulocGuardsLevel` · `/archivo/guardias` | Reutilizar plaza/estandartes. Movimiento continuo con flechas/WASD, destino mouse y control touch; colisiones de conos de antorcha y campanas. Tres patios con refugios, tres oportunidades y patrones con semilla. | Velocidad independiente del framerate, ninguna detección durante una pausa/ocultamiento; retroceso al refugio y señales de riesgo visuales además de sonoras. |
| 5 · `RoyalCodeLevel` · `/archivo/duloc` | Reutilizar emblemas. Tres fases: correspondencia grabado/letra, sellos rotatorios y combinación final de figuras recogidas conceptualmente en pantano/bosque. Validación de conjunto, pistas graduales y errores por fase. | Controles equivalentes de arrastre/rotación/teclado; resolver las tres entrega Pergamino una sola vez. |
| 6 · `DragonTowerLevel` · `/archivo/torre` | Construir escalones/obstáculos sobre el altar del castillo; rutas iluminadas por ráfagas de fuego. Cuatro runas con orden variable, posiciones seguras alcanzables, dos checkpoints y brasas reactivas. | Semillas siempre resolubles, refugios fuera de colisiones, nunca depender de un destello demasiado corto; final acredita fragmentos encontrados sin entregar todavía la pista final. |
| 7 · `MagicMirrorLevel` · `/archivo/castillo` | Separar los fragmentos del espejo existente. Cuatro fases: revelar bajo partículas, capturar piezas evasivas con límites alcanzables, rotar/encastrar y combinar Cebolla+Pergamino en el sello. Checkpoint por fase. | Verificar inventario derivado, alternativas de teclado para captura/rotación, una entrega final idempotente y viaje automático a `/final`. |

Después: recorrido completo de siete niveles, calibración con usuarios para 2–4 minutos por nivel, prueba Firebase real, epílogo y reinicio desde todas las combinaciones de progreso válidas. Reemplazar sólo `mapConfig.image` y los porcentajes al recibir la ilustración nueva.

## Verificación de esta entrega

- `npm run lint` y `npm run build`.
- `node --test tests/level-progress.test.mjs`: orden, idempotencia, migración, checkpoints, fusión contra un reset, errores por etapa, tableros y física de partículas.
- Navegador Chromium: tres vigilias completas, tres errores y redistribución, pista tras dos fallos, recarga desde checkpoint, persistencia final y bloqueo de URL de niveles 2–7 y epílogo.
- Epílogo existente mediante partida migrada: entrar/salir dos veces, reiniciar, recargar prólogo cerrado, abrir spread-01 y mapa otra vez con un único destino.
- Mouse real, touch y teclado, subtítulos, opt-in/silencio de narración, 1440×900, 390×844, 320×568 y 667×375. Sin scroll del documento.
- Tres montajes/desmontajes: canvas retirado, contexto WebGL liberado y ningún RAF pendiente del nivel. Exploración operativa con WebGL deshabilitado.
- El contrato TTS se verifica con un sustituto instrumentado en navegador; no se certifica la calidad audible de una voz instalada en otra computadora.
- Sin credenciales Firebase configuradas: guardado remoto real pendiente. Se prueba el modelo de fusión en funciones puras.

Los seis niveles pendientes no forman parte de estas comprobaciones. No afirmar que la aventura de siete niveles completa ya está lista.
