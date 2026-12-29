# H4 — Arena vertical y agarre de bordes

Autorizado mediante «dale» después de proponer H4. El usuario añade poder quedar colgado, recibir ataques y volver a subir tras tres segundos; aclara que no quiere cuenta atrás. Rama feat/h4-vertical-arena. Implementado localmente, pendiente de playtest y aceptación humana. No hay commits, push, publicación ni avance a H5.

## Entrada y controles

El menú selecciona **Arena vertical** por defecto. La plataforma plana se conserva para entrenamiento y regresiones; Fart VFX Lab permanece independiente en ?lab=fart. El juego normal no muestra sliders ni configuración del impulso; las herramientas técnicas siguen detrás de F2 o en el laboratorio independiente.

Se mantienen WASD/flechas, Espacio, cuatro habilidades, cámara con botón central/Alt + izquierdo y rueda, pausa, reinicio y menú. Cerca de un borde, si el personaje está descendiendo y dentro del alcance del agarre, se cuelga automáticamente. Después de sostenerse tres segundos puede pulsar Espacio para subir. No hay cuenta atrás: solo aparece «Espacio para subir» cuando está habilitado. Los bots también esperan los tres segundos e intentan volver. No todos los saltos o lanzamientos se salvan: hace falta estar cerca de una cara exterior, fuera de las esquinas y descendiendo.

## Datos y física

packages/shared/src/arena.ts define geometría, rampas, superficies, peligros, nodos, conexiones, spawns y detección de bordes. ArenaPhysics y ArenaView consumen esa descripción, sin importar Three.js dentro de simulation. La base mide 20 × 20 m; los niveles principales miden 10 × 10 y 4 × 4 m, con superficies a 0, 2,5 y 5 m. Dos rampas y pequeños descansos de conexión permiten subir físicamente sin atravesar el borde de las plataformas. Se conservan bordes abiertos.

Peligros: barra cinemática giratoria a 1,8 rad/s en el nivel medio; trampolín en la base con impulso para alcanzar aproximadamente 8,5 m/s verticales; zona resbaladiza con fricción cero y control/frenado reducido a 0,12. La barra transmite movimiento por contacto real, sin asignar posiciones del personaje. El trampolín tiene bloqueo de contacto de 0,7 s para evitar añadir impulsos cada tick. Locomoción y habilidades siguen aplicando fuerzas/impulsos; CCD permanece activo. Se corrigió la detección de suelo para admitir movimiento ascendente tangencial sobre rampas sin considerar el salto vertical como suelo.

El agarre añade temporalmente un soporte fijo y una articulación esférica al torso. No mueve la cápsula por asignación de posición. El torso conserva gravedad, balance y extremidades físicas; las manos visuales alcanzan el borde. El impulso de subida se separa en elevación inicial y empuje hacia dentro 0,24 s después. Un ataque cancela el soporte y cualquier ayuda de subida pendiente; hay 0,8 s de bloqueo de reagarre para que no se anule el golpe. Se liberan soporte/articulación al soltarse, resetear, respawnear o disponer la sesión. El perfil inicial de subida usa 7,5 m/s de delta vertical y 240 N·s hacia dentro; requiere revisión de sensación humana.

CombatSystem publica impactos efectivos, no simples pulsaciones. Meao, vómito y trampa de caca pueden golpear las manos de alguien colgado aunque su torso esté por debajo del piso. La caca conserva su comportamiento de trampa; no se añade lanzamiento de proyectiles. Colgado no puede lanzar habilidades propias. Los contactos visuales de líquidos usan las mallas estáticas de la arena; comida y manchas consideran la altura de los pisos.

## KOs, navegación y presentación

Solo cruzar el kill plane (−8 m por defecto) produce KO. Caer del nivel alto al intermedio no elimina. KoTracker acredita al último atacante hostil válido durante seis segundos y en la misma generación de vida. Una generación puede producir un único KO; expiración, autocaída, reset y respawn evitan crédito duplicado o arrastrado a otra vida. La barra/trampolín no inventan un atacante; pueden conservar un impacto previo válido como atribución indirecta. El HUD muestra KOs y la última caída, sin temporizador de partida ni resultado final de H6.

Respawn mantiene los tres segundos existentes. Se elige un punto de datos separado de participantes, trampas, barra, trampolín y hielo; si no hay punto seguro se espera, no se fuerza una posición ocupada. La separación entre participantes considera altura. Los bots usan un grafo con conexiones entre rampas y descansos, distinguen pisos superpuestos y evitan rutas directas a través de paredes/peligros. La cámara inicia más abierta en arena, permite zoom y acorta la distancia ante terreno interpuesto, incluido el suelo cuando se cuelga del borde exterior. No se afirma una cámara de producción para todos los entornos posibles.

## Verificación

Lint, typecheck, build y suite de 69 tests en 17 archivos correctos. Diez pruebas Chromium completas y repetición del caso de arena correctas.

Las pruebas nuevas verifican superficies/rampas contra raycasts Rapier, subida de ambas rampas mediante fuerzas, recorrido físico guiado desde base hasta cima, contacto de barra, rebote de trampolín y mayor distancia de deslizamiento en hielo. También prueban agarre sostenido, bloqueo antes de tres segundos, subida tras habilitarse, liberación por fuerza/impulso y por cada una de las tres habilidades solicitadas, liberación de articulaciones, caída a piso inferior, KO único, último atacante y expiración de crédito.

La sesión automática de 180 s con humano quieto y tres bots completó con valores finitos. En la ejecución registrada: máximos de 22 cuerpos y 17 articulaciones (base de 21/16, más un agarre simultáneo observado; límite estructural 25/20). Caídas por participante [1, 1, 2, 3], KOs [0, 2, 2, 1]. El bot que empezó en la base alcanzó aproximadamente Y=5,687 m apoyado en la cima. El recorrido físico aislado terminó aproximadamente en (0,094; 5,700; 0,021). Son pruebas automatizadas, no tres minutos de playtest humano.

La suite completa de diez casos Chromium pasó: siete regresiones del entrenamiento plano, dos de Fart VFX Lab y uno de arena vertical. La regresión plana elige su escenario explícitamente. El caso de arena comprueba selección inicial, canvas, ausencia de panel de impulso, KOs, órbita, vómito, pausa y reset; genera h4-arena-start.png y h4-arena-vomit.png en test-results. Se inspeccionaron las capturas. Tras incluir el suelo en la colisión de cámara y validar entradas del agarre, se repitió el caso de arena correctamente. Las capturas son temporales y pueden reemplazarse al ejecutar Playwright.

Build y tipos correctos; advertencia conocida del bundle compat/WASM: 5.236,96 kB / 1.915,69 kB gzip. No se promete 60 FPS a partir de estas pruebas. Quedan pendientes el playtest humano del agarre, legibilidad de la cámara en combate, balance de peligros y aceptación de H4. Sin arte final, decoración, buffs ni networking.

APIs consultadas: [Rapier: cuerpos](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/), [colliders](https://rapier.rs/docs/user_guides/javascript/colliders/).

## Revisión de cámara y velocidad

El usuario pide cámara detrás del personaje y más velocidad. Rama fix/h4-follow-camera-speed. ChaseRig sigue la intención de movimiento, con giro por el ángulo corto limitado a 2,8 rad/s. No toma yaw del cuerpo físico ni sigue el apuntado al estar quieto. Distancia inicial 6,5 m e inclinación 0,42 rad, arrastre central/Alt + izquierdo para mirar y C/botón para recentrar. Al soltar mirada manual se da una pausa de 1,1 s antes de volver gradualmente detrás si se sigue caminando. El seguimiento vertical se suaviza más en vuelo y se encuadra el borde al colgarse.

PlayerInput fija la referencia de movimiento mientras se mantiene la misma combinación de teclas. Cambiar de combinación usa la orientación actual de cámara. Esto evita que la cámara que sigue un strafe cambie a su vez el movimiento, produciendo círculos. El apuntado con cursor sigue separado. Los obstáculos interpuestos se desvanecen de forma temporal, restaurando sus materiales al despejarse o salir, en vez de encoger bruscamente el brazo de cámara. El jugador de arena nace con orientación deseada hacia la rampa; la rotación del torso sigue resolviéndose por torque, sin teletransporte durante locomoción.

Velocidad nominal 5 → 6,5 m/s, aceleración máxima 20 → 30 m/s² y respuesta al movimiento 5 → 7 s⁻¹; frenado 8 s⁻¹, salto, fuerzas de habilidades e impactGrace conservan sus valores. Humanos y bots usan los mismos parámetros. Comparación con límites anteriores usando el controlador actual: tras 1 s, velocidad efectiva 4,692 → 6,168 m/s y recorrido 3,903 → 5,214 m; a 0,2 s, velocidad 3,195 → 4,423 m/s. Las pruebas conservan la comprobación de knockback opuesto e inercia. El dash ahora recorre 3,656 m desde reposo en la prueba existente por el mayor frenado máximo; no se cambia su impulso configurado.

Las pruebas de cámara cubren inicio detrás, independencia del apuntado, giro acotado, pausa de mirada manual, suavizado vertical, encuadre colgado, recentrado y restauración de materiales. El caso Chromium nuevo mantiene strafe y verifica una trayectoria recta; también recentra y vuelve a avanzar después de reset. Las regresiones de movimiento se adaptan a la nueva orientación inicial, preservando las comprobaciones de salto/pausa/recuperación.

Con los nuevos parámetros se repiten los 180 s simulados: cuerpos/articulaciones máximos 22/17, caídas [1, 2, 4, 1] y KOs [0, 1, 1, 2]. No se exige que el mismo bot llegue a la cima durante una pelea cuyo desenlace cambió con la velocidad; la prueba física aislada de ruta completa sigue llegando a Y≈5,698 m. Se comprueba desplazamiento de todos los bots, estabilidad, límites de recursos y puntuación. El acabado y balance siguen pendientes de revisión humana; H5 no iniciado.

Verificación de esta revisión: lint, tipos, 73 tests en 18 archivos, build y once pruebas Chromium correctos. Capturas h4-arena-start.png y h4-chase-strafe.png inspeccionadas; vista desde atrás y escenario visible. Advertencia de bundle conocida: 5.239,92 kB / 1.916,56 kB gzip. Sin dependencias nuevas, commits ni publicación.

## Órbita manual y selección antes del clic

El usuario informa de giro incómodo al retroceder. Después de revisar referencias elige cámara manual con botón derecho, corrige las teclas a Q/E/R/Shift y finalmente solicita Q/E/R como selección con uso mediante clic izquierdo. Se elimina el seguimiento automático de yaw, incluido el retorno tras soltar mirada manual: avanzar, retroceder, cambiar de lado o apuntar no gira la cámara. Se conserva seguimiento de posición/altura, transparencia de obstáculos y recentrado suave solo por C/botón. El recentrado captura su destino una vez. Ambos clientes toman movimiento relativo a la cámara actual; la velocidad se conserva.

Q selecciona mear, E vómito y R trampa, sin usar cooldown. Clic izquierdo sobre canvas ejecuta: mantener para mear y una pulsación para vómito/trampa. Shift sigue inmediato. Al iniciar no hay habilidad seleccionada; sin selección el clic no hace nada. Los botones del HUD equipan sin disparar (excepto peo) y muestran selección con borde/estado accesible. Cambiar selección o girar con derecho corta fuego mantenido. Perder foco o cancelar puntero también limpia pulsaciones pendientes. R ya no reinicia; el reinicio está en interfaz. Mientras se escribe en formularios no se selecciona ni lanza.

Lint, tipos, 73 tests y build correctos. Las once pruebas Chromium se verificaron con las nuevas asignaciones: diez pasaron en la ejecución completa y se repitieron orine/vómito tras adaptar el último caso visual al clic, ambos correctos. La prueba de cuatro habilidades confirma que elegir no consume cooldown, que orbitar con vómito seleccionado no dispara, y que clic ejecuta cada selección; Shift, trap count y reset siguen comprobados. La prueba de cámara incluye retroceso y nuevo avance sin deriva lateral; los tests de rig verifican yaw fijo aun con movimiento inverso y mirada manual mantenida sin retorno. Captura de vómito con selección revisada. Bundle conocido 5.239,95 kB / 1.916,60 kB gzip. Pendiente revisión humana del esquema; sin cambios de física ni avance a H5.

## Arena ampliada sin rampas, con agujeros interiores

El usuario pide eliminar la rampa, ampliar el mapa y añadir agujeros entremedio. Rama fix/h4-larger-arena-holes. Se amplía la base de 20 × 20 a 32 × 32 m (2,56 veces la superficie), se eliminan ambas rampas y sus descansos y se mantienen las dos plataformas elevadas. Cuatro agujeros rectangulares de 4 × 6 o 6 × 4 m quedan al norte, sur, este y oeste del centro, con caminos alrededor. Su contorno tiene una línea de lectura visual; no hay suelo ni collider ocultos debajo.

ARENA_HOLES y ARENA_FLOORS definen huecos y tramos de suelo compartidos. createLabWorld permite omitir el suelo plano solo para esta arena; ArenaPhysics construye los tramos sólidos y ArenaView dibuja la misma geometría. Scene omite el antiguo cubo/grid continuo. El entrenamiento plano y Fart VFX Lab conservan su propio suelo. arenaHeight, colisiones visuales de líquido y FoodModel respetan los huecos; las gotas y comida caen sin rebotar en un plano ficticio. La cámara y los controles conservan el esquema manual con derecho y selección Q/E/R + clic.

Se reubican hielo, trampolín y spawns a zonas sólidas. Los puntos de respawn requieren margen de 0,8 m sobre superficies transitables además de distancia a participantes/trampas/peligros. Los bordes interiores admiten el mismo agarre de tres segundos, con normal hacia suelo sólido. Se conserva el kill plane y el KO único con atribución existente.

El grafo nuevo conecta caminos sólidos alrededor de los huecos; las rutas directas se muestrean cada 0,35 m. Las conexiones entre alturas solicitan salto y agarre, con recuperación tras tres segundos. Se sustituye la evasión hacia el centro por una dirección comprobada como transitable en arena: el centro puede ser una pared o un agujero. El modo plano conserva su evasión anterior.

Las pruebas obsoletas de rampas se sustituyen por raycasts que comprueban huecos abiertos y alturas reales, caída física a través de un agujero, acceso a la cima con bot/salto/agarre, agarre interior, margen de spawns y ausencia de suelo visual falso para líquido/comida. Se conservan combate, KOs, peligros, cámara y estabilidad. El bot de prueba alcanza la cima y queda apoyado después de detenerse. El protocolo de 180 s registra máximos 23 cuerpos / 18 articulaciones (límite 25/20), caídas [1, 3, 8, 5] y KOs [0, 4, 2, 2], con valores finitos. No equivale a playtest humano.

Lint, tipos, 75 tests en 18 archivos y build correctos. Chromium añade una caída por el hueco desde el spawn, comprueba un único KO de caída sin atacante y respawn seguro. Se revisó h4-larger-holes.png: sin rampas y con huecos abiertos visibles. La build mantiene la advertencia conocida de chunk compat/WASM: 5.241,62 kB / 1.917,21 kB gzip. El balance de agujeros, combate en los pasillos y acceso por agarre quedan pendientes de revisión humana. Sin dependencias nuevas, commits, publicación ni avance a H5.

Suite final de doce pruebas Chromium correcta tras el ajuste de evasión de bots. Se mantienen las regresiones del entrenamiento plano, cámara, selección/clic, líquidos y Fart VFX Lab, además de la nueva caída interior y respawn.

## Ocultar UI conservando habilidades

El usuario solicita ocultar la interfaz excepto skills. Rama fix/h4-hide-interface. H y Ocultar UI alternan una clase de presentación que oculta cabecera, paneles, ayuda, participantes, puntuación, aviso de agarre y pie. CombatHud conserva selección, cooldowns, estado y uso normal. Un botón pequeño Mostrar UI permite restaurar, igual que H. Escape abre el menú completo aunque se haya ocultado la interfaz; la preferencia local se conserva al volver, sin persistencia entre recargas.

El atajo ignora repetición, Ctrl/Alt/Meta y edición de formularios. No pausa, no modifica cámara/física y no desmonta la sesión. El caso nuevo de Chromium comprueba ambas formas de ocultar/restaurar, panel de física oculto, escritura sin activar H, skills visibles y vómito utilizable, y acceso al menú. Se inspeccionó h4-skills-only.png. Lint, tipos, 75 tests y build correctos; advertencia conocida del bundle compat/WASM: 5.242,15 kB / 1.917,36 kB gzip. Pendiente revisión visual humana, sin avance a H5.

La suite completa de trece casos Chromium pasó, incluyendo las regresiones anteriores.

## Revisión de peso: torpe sin flotar

Rama fix/h4-grounded-weight. Gravedad -16 m/s², aceleración 24 y control aéreo 0,1; velocidad 6,5, fricción 0,15 y damping 0,1 conservados. El equilibrio compensa carga gravitatoria; subir fricción impedía recuperación, por lo que se descarta. Subida y trampolín conservan altura mediante impulsos derivados de gravedad; bots saltan más cerca del borde para adaptarse al arco corto.

La regresión comparativa mide vuelo de 0,783 a 0,617 s manteniendo altura 1,06 m. Velocidad lateral tras diez ticks aéreos: 0,931 a 0,372 m/s. Frenado: 0,80 m en 0,38 s. Continúan pasando recuperación, giro, impactos, dash, ruta completa a la cima y simulaciones de 180 s. No se alteran partículas de líquido.

Lint, tipos, 76 tests / 18 archivos, build y suite completa de 13 casos Chromium correctos. Advertencia de bundle conocida: 5.242,38 kB / 1.917,43 kB gzip. Pendiente playtest humano de la sensación y balance de knockback bajo mayor gravedad; sin publicar ni avanzar a H5.

## Controles: movimiento y salto

Rama fix/h4-responsive-controls. Respuesta 7 a 9 s⁻¹, freno de inversión ×1,25 solo en suelo sin gracia de impacto. Se conservan velocidad 6,5, aceleración base 24, caída y control aéreo. Medición tras 20 ticks de movimiento: 5,197 a 5,501 m/s; tras ocho ticks invirtiendo sigue desplazándose en la dirección anterior, pero baja de 1,802 a 1,353 m/s. Deslizamiento al soltar de carrera: 0,825 m frente a 0,799 m, conservando peso.

Salto con margen de apoyo de 100 ms y pulsación pendiente 120 ms. Las regresiones verifican salto temprano tras abandonar suelo y rechazo tardío, ausencia de segundo salto aéreo, pulsación antes de aterrizar consumida una vez, expiración, cancelación por impacto/reset y compatibilidad de presets previos. La prueba antigua de salto ahora emite un evento al despegar, en vez de simular 35 pulsaciones nuevas: estas últimas pueden guardar válidamente otro salto al aterrizar. La prueba de navegador continúa comprobando una sola acción por tecla mantenida.

Verificación final: lint, typecheck, 79 tests en 18 archivos, build y 13 casos Chromium correctos. Se conservan las regresiones de habilidad, cámara, UI reducida, huecos y laboratorio independiente. Bundle con advertencia conocida: 5.243,35 kB / 1.917,74 kB gzip. Servidor local comprobado con HTTP 200. Pendiente revisión humana del control; sin publicación ni avance a H5.

## Alcance del meao

Rama fix/h4-pee-range. Alcance de 4 a 6 m. El chorro visual ya deriva velocidad de peeRange, por lo que no se cambia su perfil ni el vómito. Prueba física: empuja a 5,5 m y no a 6,5 m; prueba visual: recorrido aumenta más del 40 % y llega a más de 5,5 m conservando contacto con suelo. Las pruebas existentes de pared siguen pasando. Lint, tipos, 81 tests en 18 archivos y build correctos; permanece advertencia conocida del bundle. Pendiente playtest humano.

Comprobación de rango: dos casos Chromium correctos (cuatro habilidades y chorro líquido). Servidor de desarrollo reiniciado y disponible para probar.

## Mojón aéreo y rebote

Rama feat/h4-head-poop; incluye meao a 6 m. Se añade variante aérea contextual de R + clic, con radio 0,75 m y alcance vertical corto 1,6 m desde la salida. El acierto derriba, interrumpe habilidades y aplica rebote por impulso de altura configurada 1,2 m; conserva velocidad horizontal y no rearma dash aéreo. Cooldown de caca compartido, una tentativa por vuelo y ausencia de rebote al fallar. Las superficies bloquean detección.

Pruebas físicas cubren golpe/derribo/stun/crédito, rebote sin teletransporte, un salto normal seguido de segundo salto confirmado, intento repetido en aire, fallo lateral/desde abajo/fuera de alcance/tras techo, víctimas no disponibles, selección de una sola cabeza, rearme al aterrizar/reset, limpieza de efectos por respawn y ataque a colgado con liberación de articulación. La marca visual sigue al objetivo con geometrías/material compartidos y límite de 64 eventos, probado sin WebGL. No equivale a playtest humano.

Verificación final de esta mecánica: lint, typecheck, 91 tests en 20 archivos, build y suite completa de 14 casos Chromium correctos. Tras afinar el empuje del colgado hacia fuera se repiten simulación, build y el caso Chromium de mojón aéreo, correctos. La prueba de navegador verifica selección R, variante aérea, cooldown al fallar sin segundo salto y conservación de la trampa terrestre. Se inspecciona h4-head-poop-preview.png, una escena de poses controladas para revisar proporción y posición de la marca; no es una captura de un acierto de gameplay. h4-head-poop-miss.png corresponde al cliente real. Servidor local responde HTTP 200. Advertencia conocida del bundle: 5.247,56 kB / 1.919,00 kB gzip. Pendiente playtest humano de timing y balance; sin publicación ni avance a H5.

## Balance: mojón solo al caer

Rama fix/h4-descending-head-poop. Umbral compartido -0,1 m/s: autoridad, HUD y bots distinguen subida/ápice y descenso. La activación temprana no gasta cooldown ni intento y no se ejecuta luego sin una nueva pulsación. La regresión física cancela momentáneamente velocidad vertical mediante impulso para comprobar el ápice; confirma rechazo temprano y segundo salto solo tras nueva pulsación descendiendo. Los casos previos de acierto, fallo y colgado continúan pasando. 92 tests en 20 archivos correctos; pendiente balance humano.

Verificación final del balance: lint, typecheck, 92 tests y build correctos. Dos casos Chromium de habilidades y mojón aéreo correctos; se repite el de mojón tras precisar la posición del clic ascendente sobre canvas. Comprueba que mantener ese clic hasta el descenso tampoco dispara: hace falta soltar y pulsar otra vez. Trampa en suelo conservada y servidor local HTTP 200. Advertencia de bundle conocida: 5.247,66 kB / 1.919,03 kB gzip.

## R seleccionada y rebote dirigible

Rama fix/h4-armed-head-bounce. La señal compartida headPoopArmed se mantiene mientras R está seleccionada; solo un acierto en descenso consume cooldown e intento y dispara rebote. La ventana vertical baja de 1,6 a 0,6 m para evitar golpe lejano. Cambiar habilidad desarma; clic solo planta en suelo.

Control del rebote 0,65, frente a 0,1 normal, con fuerza limitada solo cuando se pulsa movimiento. Regresión comparativa comprueba aceleración lateral y posterior inversión durante el vuelo, y cancelación por impacto/reset. Regresiones de combate adaptadas a armado: sin consumo al pasar lejos, bloqueo por techo, golpe automático tras armar subiendo y ausencia de golpe al desarmar, límite de una víctima/rebote, colgado y salto normal seguido de bonificación. Los tests anteriores de salto ordinario siguen pasando.

Verificación final: lint, typecheck/build, 94 tests en 20 archivos y 14 casos Chromium correctos. Nuevo caso de caída alta confirma que R armada espera proximidad antes de golpear. Chromium verifica armado por selección sin clic, ausencia de consumo al aterrizar vacío, desarmado al seleccionar E y trampa terrestre conservada. Una ejecución de simulación simultánea a Chromium excedió el timeout de 5 s del protocolo de 180 s; al ejecutar las suites secuencialmente todas las pruebas pasan, sin cambiar límites ni aserciones. Advertencia de bundle conocida: 5.248,24 kB / 1.919,15 kB gzip. Pendiente playtest humano del rumbo del rebote. Sin publicación ni avance a H5.

## Restauración del peo visual

Rama fix/h4-arena-fart-vfx. Se encuentra que el cliente principal solo mostraba el anillo genérico de dash, mientras gas completo seguía en el laboratorio. ArenaFartView enlaza eventos confirmados con FartVFX/ButtSocket y FartBodyAnimation para todos los participantes. No modifica simulación ni R armada; se retira el anillo genérico duplicado.

Regresiones comprueban cuatro emisores simultáneos, gas/líneas, no repetir explosión por evento, congelación al pausar, limpieza al reset/respawn/cambio de generación, recursos acotados y dispose. 96 tests en 21 archivos correctos antes de revisión Chromium.

Verificación final: lint, typecheck/build, 96 tests en 21 archivos y cinco casos Chromium pertinentes correctos: peo en arena con Shift/pausa/reset, laboratorio independiente, presets, cuatro habilidades y R armada. Se inspecciona h4-arena-fart.png y se confirma gas visible detrás del personaje durante el dash. Servidor local responde HTTP 200. La build mantiene advertencia conocida: chunk principal 5.257,06 kB / 1.921,99 kB gzip; laboratorio 34,79 kB al compartir ahora el efecto con arena. No se atribuye un playtest humano ni se avanza a H5.

## Sesión automatizada de tres minutos

Se completa sesión real en Chromium contra tres bots: 180,75 s de simulación, 589 muestras y vídeo, sin errores de ejecución. Marcador 1/3/6/4 KOs y 9/8/3/4 caídas. Dos revisiones de código contrastan estados, cámara, navegación y combate. Ver [informe de partida](H4_PLAYTEST_3MIN.md) para hallazgos, limitaciones y prioridades. No equivale a playtest humano ni aceptación de H4; no se modifican reglas en esta tarea.

## Correcciones del match: pendiente de nueva prueba

Rama fix/h4-playtest-controls. El usuario autoriza todos los problemas del informe y añade giro intuitivo al retroceder; después prohíbe repetir pruebas hasta solicitarlo. Por ello no se ejecuta Vitest, Playwright, partida ni inspección visual automatizada en esta entrega. Los resultados de 96 tests y partidas anteriores describen versiones previas.

Cambios revisables: heading por movimiento salvo ataque válido, HUD reducido con motivos de bloqueo/agarre, cámara de caída conservada y transición de respawn sin cambiar yaw, derribo 0,7 s/recuperación 0,65 s con apoyo tolerante y asistencia por fuerzas/torque, huecos laterales más estrechos que dejan corredores de 2 m y grafo centrado, decisiones bot de combate incluso con ruta y rangos compartidos. Se añade previsualización geométrica de cabeza y se resuelven prioridad de Shift/control del rebote al propulsarse.

Pendiente cuando el usuario lo solicite:

- Retroceder y cambiar dirección después de mover el cursor, con y sin disparar, sin autorrotación de cámara.
- Derribo/recuperación contra pared con impactos repetidos; control devuelto sin borrar knockback ni caer en ciclos prolongados.
- Respawn desde agujero y borde conservando órbita, HUD con H y subidas tras tres segundos.
- R automática, señal de contacto y combo rebote→Shift; prioridades simultáneas.
- Navegación bot entre alturas y pasillos nuevos, uso de meao entre 4 y 6 m y seguridad del dash.
- Regresiones completas y otra sesión comparable de tres minutos, sin extrapolar que los parámetros nuevos ya estén equilibrados.

Verificación permitida: ESLint/Prettier, TypeScript y build correctos. No se ejecutaron suites ni partida, conforme a la instrucción del usuario. Sigue la advertencia conocida del bundle; no implica validación del comportamiento nuevo en juego. El giro responde también durante propulsión propia; la gracia de golpes enemigos conserva su prioridad.

## Centro abierto: nueva prueba autorizada

El usuario solicita eliminar los cubos y hacer otra partida grabada, autorizando pruebas tras la pausa anterior. Rama fix/h4-open-center-match. ARENA_BOXES vacío, sin colliders ni agarres superiores; spawns bajos, grafo base y barra/pivote a suelo. Las fixtures de agarre/ataque se trasladan al borde exterior real; acceso a cima se sustituye por tránsito físico del centro y rutas alrededor de huecos. Se añaden invariantes del grafo y raycast horizontal del centro.

ESLint/Prettier, tipos/build y 98 tests en 21 archivos correctos. La primera suite Chromium dio 13/15: el formulario no aceptaba 0,65 s de recuperación por step 0,1, corregido a 0,05 y repetido correctamente. El caso de caída usaba un corredor que ahora es sólido y luego un desplazamiento de teclado con demasiado arrastre; se adapta con pulsos físicos para alinear sobre el hueco, comprueba la posición dentro de él antes de caída y vuelve a pasar. Los dos casos afectados se repitieron sin suprimir validaciones ni alterar física para aprobarlos. Quedan cubiertos los 15 casos, sin atribuir una ejecución final única de toda la suite.

Una sola sesión grabada de 180,85 s de simulación contra tres bots, 626 muestras y cero errores; marcador 2/3/9/7 KOs y 8/11/7/6 caídas. Informe [centro abierto](H4_PLAYTEST_OPEN_CENTER_3MIN.md), vídeo en test-results/playtest-open-center-3min/partida-centro-abierto-3min.webm. Se conserva la grabación anterior. Órbita manual conservada tras cinco cambios de generación posteriores; recuperación humana más corta en el tramo muestreado, aunque persisten cadenas de impactos y falta validar R con humano.

La build mantiene advertencia conocida de tamaño de chunk: 5.260,09 kB / 1.922,91 kB gzip. SwiftShader en la grabación no valida rendimiento de GPU del usuario. Sin publicación, aceptación automática de H4 ni avance a H5.

## Paquete Windows

Build/tipos y lint correctos. ZIP extraido en ruta con espacios y ejecutable real en modo de comprobacion: HTTP/assets/HEAD, errores y limites de ruta/Host, arena, gas y laboratorio correctos. Sin errores de pagina ni solicitudes externas; servidor detenido al finalizar. No se repite partida ni se afirma verificacion humana del GUI en otro PC. Ver WINDOWS_PLAYTEST.md.

## Animaciones y arreglos de segunda ronda

Checkpoint previo local 57fc775, etiqueta checkpoint/h4-before-animation; cambios posteriores en feat/h4-animation-feel. No se ejecuta empaquetado ni se actualiza el ZIP por instrucción del usuario. No se repite una partida de tres minutos.

Regresiones añaden dash instantáneo contra la dirección física anterior, protección al salir de recuperación, trampas superpuestas que no se disparan dos veces sobre el caído, caminata alternada basada en velocidad, congelación de pose, transiciones salto/caída/aterrizaje, poses de ataque/agarre y ausencia de escritura en snapshot. El ragdoll conserva transforms físicos y se comprueba liberación de meshes. El caso de expulsión/respawn se dirige al borde más cercano: un impulso fijo hacia +X desde cualquier posición no garantiza caer atravesando toda la arena con IA y recuperación nuevas; se conservan aserciones de todas las vidas, separación segura y recursos.

104 tests en 22 archivos correctos, tipos/build correctos. Cinco casos Chromium pertinentes pasaron antes del último afinado visual: cuatro habilidades, R armada, peo de arena, laboratorio independiente y poses procedurales/pausa. Capturas h4-anim-walk/fall/pee/vomit/trap inspeccionadas para revisar postura, proporción y continuidad de efectos. No sustituyen playtest humano de estilo o balance de R. La build mantiene advertencia conocida de bundle: 5.265,34 kB / 1.924,80 kB gzip.

Verificación final de esta capa: 104 tests en 22 archivos, ESLint/Prettier, TypeScript y build correctos. En Chromium la pasada completa dio 15/16, incluido el caso de poses, pausa y ataques. La aserción restante de caída interior leía Z después de que el impulso horizontal ya había llevado el cuerpo más allá de la abertura; se comprueba ahora entrada dentro del hueco antes de soltar movimiento y después caída/KO/respawn, sin relajar límites ni cambiar física. Caso repetido correctamente. Quedan cubiertos los 16 casos, sin afirmar que la pasada completa original fue verde.

El checkpoint local 57fc775 y su etiqueta se conservaron; no se hizo push en esta tarea. El SHA256 del ZIP anterior sigue 7D34FB06A013069767ECC8147FA073C511A1CD2CDA1C7CE3D82252BEE4E99C3A: no se empaquetó ni se actualizó. Falta aprobación humana de la intensidad de animación y balance de R; no se marca H4 aceptado.

## Presión del meao

Rama fix/h4-pee-push. Valor 24 m/s² a 60 kg frente a 12 anterior. Prueba de 30 ticks sobre objetivo quieto: 1,149 a 2,607 m/s y 0,446 a 1,009 m desplazados. Se comprueban rango/canal/cooldown sin cambios; pared y alcance conservan regresiones. 105 tests en 22 archivos correctos. No se actualiza el ZIP ni se repite match.

Verificacion de presion completada: lint, tipos/build, 105 tests y dos casos Chromium de habilidades/chorro correctos. Servidor local HTTP 200; ZIP conservado.

## Gestos secundarios y manos tangenciales

- `npm run lint`: correcto; `npm run build`: correcto, incluye typecheck estricto. Permanece advertencia de tamaño del bundle.
- `npm test -- --reporter=dot`: 110 tests correctos / 22 archivos. Incluye apoyo tangencial de ambas manos en cuatro orientaciones, conservación del snapshot, liberar recursos, frenada/giro/borde, impacto direccional y exclusión del dash propio, agarre/subida/rebote, KO inicial y respawn, pausa y cara de ataque/alivio.
- Regresión Chromium: 16/16 correctos en test-results/expressive-gestures. El build se actualizó durante la ejecución; los primeros casos se iniciaron con el bundle anterior. Los casos finales de ataques y animación se ejecutaron tras actualizarlo. Se repite el caso de animación con assertions nuevas para gesto en pausa y alivio.
- Inspección visual diagnóstica con CharacterView real: test-results/h4-grip-four-directions.png muestra cuatro poses de agarre y palmas separadas sobre bordes orientados a los cuatro puntos cardinales. Es una vista de poses controladas, no una partida ni una prueba humana de agarre.
- Servidor dev HTTP 200 en http://127.0.0.1:5173/. Sin generar ZIP ni repetir la partida de tres minutos. H4 pendiente de revisión humana de sensación y animaciones.

Repetición dirigida posterior al build: caso de poses procedural correcto (1/1), incluyendo congelación de data-character-gesture durante pausa y transición a alivio tras soltar orine. `npm run typecheck` y `git diff --check` finales correctos.

## Carga local de doce bots: grabación autorizada

Ver H4_PLAYTEST_12BOTS_2MIN.md. Una partida de ~2 min con doce bots y humano asistido; 237 muestras, 57 caídas/49 KOs acreditados, cero errores de ejecución. Registro detecta un pico aislado de jointError de 0,845 m durante agarre y cámara sin acción durante respawn: pendientes, no se proclama estabilidad completa. FPS mediano 17,42 en SwiftShader software con grabación; no equivalente a GPU real. Lint, build/typecheck y 113 tests / 23 archivos correctos. Sin paquete nuevo ni repetición automática.

## Doce bots permanentes, placas y hélice reforzada

- `npm run lint`, `npm run build` con typecheck: correctos. Advertencia de tamaño de bundle conservada.
- `npm test -- --reporter=dot`: 115 tests / 24 archivos correctos. Nuevas pruebas físicas comprueban las cuatro direcciones de lanzamiento, límites de impulso, cooldown sin apilado por tick, ausencia de teletransporte, derribo tangencial de hélice y exclusión de respawn/actores por encima del barrido.
- Navegador: 15/16 correctos en test-results/twelve-bots-traps-regression. El caso de menú ampliado falló porque el test no volvía al menú después de tres bots antes de intentar doce. Corregido el recorrido y los contadores esperados; repetición dirigida en test-results/twelve-bots-traps-menu correcta (1/1), cubre doce seleccionados por defecto, 13 participantes, cambios de cantidad y reset. No se atribuye un pase íntegro a la primera ejecución.
- ZIP actualizado ShitHappens-Windows-H4-20261229-114459-596.zip, verificación real del archivo extraído correcta. Incluye inicio con doce bots, 13 participantes, peo y laboratorio, sin solicitudes externas ni errores de página. Primer intento de verificación interrumpido por ECONNRESET local; segundo completo pasó sin cambiar el archivo. Ver WINDOWS_PLAYTEST.md para hash/ruta/evidencia.
- Consulta de peligros compartida con navegación y spawn. Cuatro placas señalizadas cerca de huecos y hélice de 6 m; dos pads originales desplazados fuera de su radio. No se repite match grabado ni se resuelven hallazgos de cámara/agarre del informe anterior en esta tarea. Balance y rendimiento con doce bots en GPU real pendientes de prueba humana.

## Ciclo local por rondas

Lobby, rondas/tiempo, Tab, podio, revancha e interfaz limpia con H implementados por solicitud del usuario. Respawn de dos segundos y captura gradual del agarre revisados. Ver LOCAL_MATCH_VALIDATION.md: 120 tests correctos, regresiones de navegador cubiertas en ejecuciones documentadas y prueba dirigida de agarre inclinado. Revisión humana pendiente; sin nueva partida grabada ni ZIP.
