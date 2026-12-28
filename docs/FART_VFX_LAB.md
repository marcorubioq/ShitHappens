# Fart VFX Lab

Laboratorio independiente autorizado por el usuario dentro de H3, rama feat/h3-fart-vfx-lab. Abrir [el laboratorio local](http://127.0.0.1:5173/?lab=fart) o usar el enlace del menú de entrenamiento. El entrenamiento y el vómito se conservan. La base anterior tenía un módulo de vómito dentro del entrenamiento; no existía una pantalla independiente llamada Vomit VFX Lab.

## Uso

WASD/flechas mueven al personaje amarillo respecto de la cámara; Espacio salta y Shift reproduce el peo. Reproducir activa al jugador; Los cuatro solicita las cuatro habilidades simultáneamente. Reiniciar escenario devuelve personajes/objetos al inicio y limpia efectos. Repetir automáticamente solicita una nueva ráfaga cada 3,5 s, sujeta a estado físico, cooldown y disponibilidad aérea. Pausar congela física y efectos, pero permite inspeccionar con cámara orbital.

Orbital y Gameplay usan botón derecho para orbitar y rueda para distancia. Gameplay acompaña al jugador conservando el ángulo elegido, sin girar al retroceder. El panel incluye todos los parámetros solicitados, radio visible, pausa, restauración y presets JSON versión 1 mediante archivo o texto. Exportar descarga un archivo y deja el texto en el panel. Se validan campos completos, rangos finitos, colores hexadecimales y booleanos antes de aplicar; límite 12 kB. No requiere recargar ni recrear la sesión para editar valores. Los valores físicos se usan en el próximo impulso; los visuales actualizan el efecto activo.

## Separación de sistemas

| Módulo                                               | Responsabilidad                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------- |
| packages/shared/src/fart-lab.ts                      | Configuración, límites y formato de presets                       |
| packages/simulation/src/abilities/fart-ability.ts    | Anticipación, disponibilidad aérea, cooldown, impulso y knockback |
| packages/simulation/src/gameplay/fart-lab-session.ts | Mundo Rapier local, cuatro personajes, props y eventos            |
| apps/client/src/rendering/fart/fart-vfx.ts           | FartVFX reutilizable; no importa Rapier ni FartAbility            |
| apps/client/src/rendering/fart/body-animation.ts     | Resorte visual amortiguado, sin modificar colliders               |
| apps/client/src/rendering/fart/air-distortion.ts     | Pase opcional de refracción aproximada en pantalla                |
| apps/client/src/rendering/fart/fart-lab-view.ts      | Escenario, cámaras, personajes y presentación                     |
| apps/client/src/labs                                 | Entrada independiente, bucle fijo e interfaz React                |

El ButtSocket se calcula en (0, −0,28, −0,34) respecto del torso y rota con él. FartVFX consume poses y disparos genéricos. Produce una explosión de partículas, un chorro posterior durante la expulsión y nubes que conservan posiciones en el mundo al desplazarse el emisor. Los billboards usan un shader procedural con silueta lobulada suave, giro, turbulencia, sombreado ilustrativo y transición amarillo verdoso/oliva/marrón. No hay texturas descargadas ni bordes rectangulares opacos.

Un pool de 2.048 partículas comparte un InstancedMesh y un material; las partículas se ordenan de atrás hacia adelante. Otros pools contienen 16 ondas de torus 3D (geometría compartida) y 128 líneas instanciadas. Las ondas se expanden y desaparecen en 0,45 s y las líneas duran 0,24 s. Se reutilizan geometrías/materiales y se liberan buffers, listeners y targets al salir. Respawn limpia por emisor; reset limpia globalmente. Las partículas no tienen cuerpos físicos ni se sincronizan por red.

La distorsión está apagada por defecto. Al activarla, el escenario se dibuja en un render target y un segundo pase desplaza UV cerca de los cuatro emisores durante la expulsión. Es una aproximación de calor/aire, no refracción volumétrica; desactivarla evita ese pase adicional. El tono de salida conserva la conversión de color del render normal. La cámara recibe vibración breve con decaimiento y la escena un destello verde amarillento.

## Física y configuración inicial

Se reutiliza CharacterSimulation: cápsula dinámica y cuatro extremidades con articulaciones por personaje. Mundo de 30 cuerpos dinámicos: cuatro personajes de cinco cuerpos más diez cajas de 3 kg. Tres bloques fijos tienen alturas de 0,6, 0,9 y 2,3 m sobre la plataforma de 20 × 20 m, con bordes abiertos. Al caer bajo −8 m se realiza un respawn explícito; no hay teletransporte durante locomoción o propulsión.

Anticipación de 0,18 s, seguida de un único impulso direccional de 460 N·s con componente vertical del 10 %. Knockback inicial 420 N·s, radio 3,5 m y falloff cuadrático (1 − distancia/radio)², con oclusión estática. Cooldown de 1,7 s y máximo un uso aéreo hasta aterrizar. Desactivar dash aéreo bloquea el disparo en el aire. Las solicitudes se procesan a 60 Hz después de preparar locomoción y antes de world.step. CCD está activado en cuerpos y props. El presupuesto de impulso evita añadir velocidad por encima de 20 m/s en personajes y 12 m/s en props; no se sobrescribe la velocidad existente. Esos presupuestos limitan esta habilidad, no prometen limitar cualquier velocidad resultante de gravedad/colisiones.

Expulsión visual de 0,42 s, densidad 100 partículas/s, tamaños 0,22 → 0,85 m, expansión 5,5 m/s, turbulencia 1,6, opacidad 0,5 y vida de nube 1,8 s con variación por partícula. Squash & stretch 0,8, rigidez 110, amortiguación 12 y vibración 0,35. El resorte se integra a 120 Hz con deformación acotada. Anticipa comprimiendo, se estira e inclina durante propulsión, mueve extremidades visualmente y recupera elasticidad. Ninguna deformación cambia el collider ni los snapshots físicos.

## Validación y límites

Lint, tipos, 55 tests en 14 archivos y build correctos. Las pruebas nuevas cubren presets inválidos, anticipación/impulso único, falloff, oclusión, carga aérea, 30 s simulados de ráfagas repetidas con configuración máxima y número constante de cuerpos. Una prueba Rapier comprueba que el impulso máximo no atraviese una pared fija de 0,1 m de espesor. Las pruebas visuales cubren el socket rotado, cuatro emisores, pool, pausa, estela en coordenadas de mundo, drenaje, recursos y recuperación del resorte.

La suite completa de nueve pruebas Chromium pasó, incluidas las siete regresiones existentes de movimiento, combate, orine y vómito. Los dos casos nuevos prueban cuatro ráfagas, pausa, drenaje, distorsión activada, cambio de cámara, reset, exportación/importación de presets y repetición automática; se revisaron fart-four-burst.png, fart-trails.png y fart-distortion.png en test-results. La primera revisión motivó reducir impulso, tamaño, opacidad y ráfaga inicial para mantener legibilidad. Se corrigió la conversión de color del pase opcional. No se afirma un benchmark de 60 FPS: el panel muestra métricas del dispositivo y el coste de transparencia crece con densidad/tamaño/superposición. Los pools acotan memoria, no el fill rate de la GPU.

La build conserva la advertencia conocida del chunk compat/WASM (≈5,22 MB / 1,91 MB gzip); el laboratorio visual carga un chunk aparte de ≈42 kB. No se añadieron dependencias ni networking. La aprobación humana del acabado y el balance siguen pendientes. No se inicia H4 ni se integra este preset en el combate normal; no hay commits ni publicación.

Fuentes de API consultadas: [Three.js](https://threejs.org/docs/), [Rapier 0.21: rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/).

Revisión de controles posterior: tanto Orbital como Gameplay giran manteniendo el botón derecho; izquierdo sin acciones del escenario. Gameplay conserva el ángulo elegido y no gira al retroceder. Shift sigue expulsando gas. El reinicio usa Reiniciar escenario, ya que R se reserva a trampa en el entrenamiento general.
