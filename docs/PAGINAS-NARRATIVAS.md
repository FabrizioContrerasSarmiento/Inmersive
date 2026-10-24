# Páginas narrativas tras las victorias

Los originales están en `public/levels` y `public/3d`. No se alteraron. `data/narrativePages.js` centraliza imagen, personaje, orientación y rectángulo reservado (porcentaje de la imagen). `Experience` guarda con `completeLevel` antes de abrir la página. El destino sigue siendo mapa, o epílogo únicamente con siete niveles completados. No hay avance automático.

| Nivel / ID | Ilustración | GLB | Movimiento disponible |
| --- | --- | --- | --- |
| 1 / luciernagas | 1.png | shrek.glb | Pose estática: 3 mallas, sin skin ni clips |
| 2 / pantano | 2.png | donkey_pocket_shrek_and_animations.glb | Clips propios: int_footTap1, gift_mexican, tickleLoop |
| 3 / bosque | 3.png | puss_in_boots_no_rig_pocket_shrek.glb | Pose estática: 2 mallas, sin skin ni clips |
| 4 / guardias | 4.png | mongo_shrek.glb | Procedural: brazos, antebrazos, columna y cabeza; no posee huesos de piernas |
| 5 / duloc | 5.png | shrek_super_slam_pinocchio.glb | Pose estática: 16 grupos por material; brazos/piernas agrupados bilateralmente, sin articulaciones |
| 6 / torre | 6.png | henrys_shrek_dragon_free_download.glb | Procedural: alas, brazos, patas, cuello, mandíbula y cola |
| 7 / castillo | 7.png | fiona_shrek_without_the_car_thing.glb | Procedural: brazos, antebrazos, muslos, pantorrillas, columna y cabeza |

Todos son GLB con texturas embebidas. Burro incluye 79 clips; no se transfieren clips a otros esqueletos. Los nombres exactos de huesos se validan contra los originales en las pruebas. Shrek, Gato y Pinocho necesitan una versión articulada (skin con pesos y esqueleto, o piezas separadas con pivotes de articulación) para bailar de verdad. Mongo necesita huesos y pesos de piernas si se desea añadir pasos independientes de los pies. No se simula un baile girando los modelos estáticos completos.

La página tiene controles de pausa, cambio de paso (también mediante raycasting sobre el personaje) y Continuar. Tab permanece dentro de los controles. Movimiento reducido conserva una pose, sin baile ni rebote. La lectura ampliada usa la misma imagen y desplaza la vista hacia su columna escrita; el texto del relato no se reconstruye en HTML. En retrato, la vista completa es pequeña por la proporción horizontal original: se ofrece ampliar para leer.

Se precargan la ilustración y los bytes de un único personaje al entrar al nivel. El caché de bytes retiene sólo el último modelo; cada canvas posee y libera su renderer, geometrías, materiales, texturas, skeletons y mixer. Burro pesa aproximadamente 37 MB, por lo que puede tardar en conexiones lentas. La ilustración y Continuar permanecen disponibles durante la carga y ante errores del modelo. Se reutilizan Three.js, GSAP y el audio procedural con mute; sin dependencias nuevas.

Verificación: siete páginas en escritorio y móvil emulado, lectura ampliada, reingreso, cuatro animaciones activas y pausa comprobadas por capturas, errores de carga y navegación. Las siete victorias se inyectaron en el callback real `onComplete` como fixtures de integración: se verificó guardado y destino con el nivel 7 primero y el último pendiente al final. No se jugaron otra vez los siete puzzles completos para esta modificación. Las rutas temporales de inspección se eliminan antes de la entrega.

Checks finales: 40 pruebas aprobadas y lint aprobado. `npm run build` se ejecutó pero falló al descargar las fuentes existentes de Google (IM Fell English, Marcellus SC y Uncial Antiqua). No hubo excepciones JavaScript en los recorridos de integración; permanece una advertencia anterior de Three.js sobre PCFSoftShadowMap en las escenas de niveles/final. En las pruebas de fallo de red se esperan los mensajes de recursos bloqueados. Los siete niveles siguen abiertos con NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS=true en el archivo local ignorado.
