# Three.js directo en el Libro de los Cuentos

La portada y las tres locaciones utilizan Three.js sin React Three Fiber. Todo el contenido visual se construye con geometrías simples y shaders. No se descargan modelos, imágenes ni audio de la película.

## Separación de responsabilidades

`BookScene.js` conserva su escena independiente: tapa, contratapa, lomo, capas de papel, bisagra, hoja rasgada, mesa y motas. La bisagra gira hasta completar la apertura y entonces notifica a React mediante `onOpened`. Los textos del libro son elementos HTML con las fuentes de `next/font/google`, posicionados proyectando puntos del libro a coordenadas de pantalla.

`ChapterScene.js` administra renderer, cámara, eventos y recursos para todos los capítulos. `createChapterWorld(scene, chapterId)`, en `lib/chapterWorlds.js`, crea un escenario nuevo según el destino. No se comparte ni recolorea un objeto principal entre locaciones.

`ChapterInteraction.js` conserva el estado del puzzle en React y entrega una instantánea al renderer mediante referencias. Cambiar un símbolo o el ángulo no recrea la escena. Sólo una resolución válida llama a `onDiscover`, que sigue utilizando el hook de progreso existente.

## Construcción de cada escenario

### Pantano

- Plano de agua oscura con shader de ondas suaves, estático con movimiento reducido.
- Árboles y raíces con `TubeGeometry`, nenúfares planos y un tronco de apoyo.
- Perfil orgánico interpolado con `CatmullRomCurve3`; ocho porciones de `LatheGeometry` construyen las capas de cebolla.
- Nervaduras longitudinales, brotes planos, raíces pequeñas y un corazón de pergamino claro.
- Cada capa se desplaza hacia afuera al examinarla; aumenta una luz cálida interior.
- Motas verdes suaves, con puntos y un fragment shader circular.

### Duloc

- Muro de bloques, suelo de baldosas, torres almenadas y estandartes rojos.
- Panel de madera oscura, bordes dorados y tres relieves: llave, sol y corona.
- Cada pulsador tiene su propio material y acción de raycasting.
- El orden correcto es Sol → Corona → Llave. El error reinicia la secuencia, tiñe la luz y mueve brevemente el panel.
- Un pergamino aparece bajo los pulsadores al resolver el mecanismo.
- En pantallas estrechas los estandartes se sitúan encima del panel para conservar la identidad del lugar.

### Castillo del Dragón

- Piedra oscura, altar escalonado, antorchas y ceniza ascendente.
- Marco ovalado extruido con hueco central, volutas tubulares y una corona.
- El cristal usa un shader de reflejo estilizado; no es un reflejo real de cámara ni un efecto cósmico.
- Un haz geométrico cambia su punto de llegada al girar el espejo. El ángulo objetivo es 20°.
- La alineación ilumina el cristal y la marca dorada.
- Las antorchas se acercan al espejo en móvil.

## Interacción y accesibilidad

El raycaster convierte la posición del puntero dentro del canvas a coordenadas normalizadas. Busca intersecciones exclusivamente con los objetos interactivos. Desde la malla encontrada se recorre su jerarquía hasta `userData.action`.

Un clic/tap requiere que el movimiento entre presión y liberación sea pequeño. En el espejo, un arrastre horizontal produce un paso en la dirección elegida; un toque avanza a la derecha. Los mismos comandos se ejecutan desde botones HTML con etiquetas accesibles. La página se puede recuperar incluso si WebGL no está disponible.

Las locaciones selladas no montan una escena. `isChapterUnlocked` exige las pistas precedentes antes de permitir la interacción.

## Renderizado y movimiento

- `PerspectiveCamera` ajustada al aspecto real del contenedor, observado mediante `ResizeObserver`.
- `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.
- `requestAnimationFrame` para renderizar. En capítulos, limitación aproximada a 30 fps.
- La pestaña oculta pausa los frames. Al volver se reinicia el tiempo base.
- Con `prefers-reduced-motion` se dibuja al cambiar estado, tamaño o interacción; no se mantiene un bucle de animación esencialmente estático.
- GSAP anima una entrada breve de iluminación. Las páginas, cursor y recompensas tienen sus propios componentes y limpiezas.
- La recompensa persiste antes de volar al inventario para que salir durante la animación no pierda progreso.

## Limpieza al desmontar

1. Marcar el renderer como desmontado y cancelar el RAF.
2. Desconectar el observador de tamaño y listeners de puntero, visibilidad y preferencias.
3. Revertir el contexto de animación de GSAP.
4. Recorrer la escena y reunir geometrías/materiales/texturas únicos en conjuntos.
5. Ejecutar `dispose()` de cada recurso; también de las texturas en uniforms si hubiera.
6. Ejecutar `renderer.dispose()`, liberar el contexto WebGL y retirar el canvas.

El audio pertenece a `NarrativeRuntime`, que persiste entre rutas: cambiar de escena no recrea AudioContext ni pierde el estado de silencio. Al desmontar ese proveedor se detienen y desconectan nodos y se cierra el contexto.
