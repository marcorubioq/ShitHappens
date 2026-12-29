# Gameplay y tuning

Todos los valores son iniciales y editables, no balance comprobado.

## Controles de escritorio provisionales

WASD/flechas: movimiento relativo a cámara. Espacio: salto/subida de borde cuando está habilitada. Q/E/R seleccionan chorro/vómito/trampa, sin ejecutar. Clic izquierdo sobre el escenario ejecuta: mantener para chorro y un clic para vómito/trampa. Shift lanza peo directamente. Mantener botón derecho y arrastrar: cámara; rueda: distancia; C: recentrar. Reinicio mediante botón de interfaz. Escape: menú; F2: debug. No capturar teclas mientras se escribe en UI; liberar entrada al perder foco o cancelar puntero. Las revisiones siguientes conservan la historia de controles anteriores.

## Física de personaje

Altura 1,4 m; cuerpo dinámico; masa inicial orientativa 60 kg; velocidad objetivo 5 m/s; salto 1,5 m; aceleración, fricción, amortiguación y torque de enderezado ajustables. Movimiento por fuerzas/aceleración; limitar fuerzas de locomoción durante impactos. Mantener contactos y detección de suelo estables. CCD si los tests muestran tunneling.
Estados: normal, aire, inestable, derribado/ragdoll, recuperación, eliminado. Recuperación inicial 1 s ajustable, solo si condiciones de espacio/suelo son válidas. Evitar colisiones duplicadas al cambiar cuerpo principal a ragdoll. Probar activo/pasivo por separado. Si active ragdoll no es estable, usar híbrido con torso dinámico y extremidades visuales/joints limitados, reportar el compromiso. Elasticidad con squash/stretch o resortes visuales; nunca afectar autoridad por apariencia.

## Habilidades (cooldowns propuestos)

| Habilidad | Parámetros                                                                                               | Reglas                                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Mear      | alcance 4 m, empuje objetivo 12 m/s² a masa de referencia, canal máximo 2 s, cooldown 2 s tras finalizar | barrido/raycast bloqueado por paredes, fuerza continua por tick, reducción movilidad; stun interrumpe; partículas separadas             |
| Vomitar   | cono 2,5 m, preparación 0,25 s, stun 0,8 s, cooldown 4 s                                                 | golpe frontal, bloqueado por obstáculos, cancela canalización; breve inmunidad a nuevo stun tras recuperarse (ajustar)                  |
| Cagar     | preparación 0,4 s, duración 15 s, cooldown 6 s, máximo 2 trampas por jugador                             | colocar sobre suelo válido; trigger de un solo uso, derribo; evitar activación instantánea propia, limpiar al expirar                   |
| Peo       | recorrido objetivo 4 m, cooldown 3 s, radio inicial 2 m                                                  | impulso direccional, knockback radial en salida; 1 dash aéreo hasta aterrizar; no atravesar colliders; sin invulnerabilidad por defecto |

No usar buffs ni medidores corporales en H0–H7. Ajustar cooldowns en pruebas. El alcance de fuerzas/dash es un objetivo, no una teleportación. Definir si charcos de orina se agregan tras validar chorro, para no duplicar mecánica de trampa.

## Bots

Local: menú Entrenamiento con 0–3 bots, iniciar/reiniciar sin backend. Bots emiten PlayerInput, nunca cambian posición por fuera de la simulación. IA a 5–10 Hz inicial; física a 60 Hz. Máquina simple Seek/Chase/Attack/Evade/Recover/Navigate; respawn gestionado por reglas. Target cercano válido, márgenes de borde, raycasts hacia suelo y obstáculos, waypoints por nivel/rampa, reacción configurable, desempate de objetivos, sin ventaja artificial. H2 movimiento; H3 habilidades; H4 navegación vertical. Seed configurable para pruebas reproducibles donde sea posible; no asumir determinismo entre runtimes. Mostrar estado/target en debug. Dificultad por reacción, agresividad y precisión, no masa/cooldown extra.

## Arena

Physics Lab: 20 × 20 m base, 10 × 10 m nivel 2, 4 × 4 m nivel 3, 2,5 m de diferencia vertical por nivel. Blockout sin texturas. Al menos dos rutas entre niveles cuando el espacio lo permita; rampas transitables y bordes visibles. Spawns seguros separados de hazards. Evitar plataformas que oculten totalmente al jugador; cámara con manejo de oclusiones. Config de arena compartida, geometría de colisión separada de malla.

- Barra giratoria: velocidad y empuje ajustables; evitar golpes duplicados por tick.
- Trampolín: impulso vertical limitado y cooldown de contacto.
- Superficie resbaladiza: material de baja fricción; comprobar locomoción y recuperación.
- Kill plane configurable por debajo de la plataforma (p. ej. Y=-8 m con base Y=0). Caer de un piso al inferior no elimina.

## Deathmatch

180 s; 1 punto por KO atribuido; respawn 3 s con spawn seguro y breve protección contra spawn camping si se necesita. Suicidios sin puntos. Atribuir caída/obstáculo al último enemigo con impacto válido dentro de ventana inicial 5 s; si no hay agresor válido, muerte ambiental sin punto. Un KO por vida. Reiniciar estados, velocidades, cooldowns y registros de impacto al respawn; limpiar trampas al finalizar partida. Empates compartidos. Pausar local no equivale a pausar online. H6: temporizador, HUD, scoreboard y resultados.

## Panel debug

F2: FPS, tiempos de frame y step, colliders, velocidad, fuerzas, estado físico, estados/targets de IA y cooldowns, cantidad bots, restart, presets JSON con versión y validación; reset defaults. Los cambios deben quedar limitados a local/debug autorizado. No construir todos los controles en H0: incorporar conforme cada sistema exista.

## Escena de verificación H0 (2026-12-28)

Configuración en `packages/shared/src/index.ts`; valores SI validados al crear el mundo. Plataforma de 20 × 20 m con superficie Y=0, cubo de 1 m, centro inicial Y=5 m, masa 60 kg, gravedad −9,81 m/s², restitución 0,35 y fricción 0,7. Fixed delta 1/60 s. CCD habilitado con predicción soft CCD de 0,5 m (rango configurable 0–2 m), tras detectar penetración excesiva con los valores del motor.

Son valores del cubo de prueba, no parámetros aceptados del personaje. La cámara es fija. Los botones repiten la caída (respawn explícito) y pausan/reanudan la simulación local; no hay controles de gameplay todavía.

## Physics Lab H1 (2026-12-28)

Valores por defecto y rangos en `packages/shared/src/character.ts`. Modificar por panel F2 y aplicar/reiniciar; se validan antes de crear el mundo. No son balance aceptado por playtest.

| Parámetro                                 | Valor inicial                                                        |
| ----------------------------------------- | -------------------------------------------------------------------- |
| Cápsula                                   | radio 0,3 m + semisegmento 0,4 m; altura total 1,4 m                 |
| Masa                                      | torso 60 kg + cuatro extremidades de 1 kg                            |
| Gravedad / paso                           | −9,81 m/s² / 1/60 s                                                  |
| Velocidad / aceleración máxima            | 5 m/s / 20 m/s²                                                      |
| Ganancia hacia objetivo / frenado         | 5 s⁻¹ / 8 s⁻¹                                                        |
| Control aéreo / control durante impacto   | 0,2 / 0,1 del límite de aceleración                                  |
| Salto objetivo / bloqueo de suelo inicial | 1,5 m / 0,2 s                                                        |
| Fricción / restitución                    | 0,15 / 0                                                             |
| Amortiguación lineal / angular            | 0,1 s⁻¹ / 0,5 s⁻¹                                                    |
| Equilibrio / damping / torque máximo      | 360 N·m / 60 N·m·s / 360 N·m                                         |
| Derribo / recuperación mínimos            | 1 s / 1 s; se prolongan hasta cumplir condiciones físicas            |
| Prioridad del impacto                     | 0,4 s                                                                |
| Bisagras                                  | cuatro, límites ±1,2 rad; stiffness 14 N·m/rad y damping 2 N·m·s/rad |
| Impulso de prueba I                       | (240,120,0) N·s, torque (0,0,−28) N·m·s                              |
| Predicción soft CCD                       | 0,3 m en torso, CCD habilitado en cuerpos                            |

Estados: grounded, airborne, unstable, downed, recovering y fallen. Recuperación requiere contacto con suelo, velocidad menor de 3 m/s, tiempo mínimo y tilt final menor de 0,25 rad. Tilt mayor de 1,1 rad provoca derribo. Y menor de −8 m marca caída al vacío y requiere R/reinicio manual en H1; no existe puntuación ni respawn de partida todavía.

La cámara arranca con yaw 0,55 rad, pitch 0,5 rad y distancia 7 m; arrastre a 0,005 rad/píxel horizontal y 0,004 rad/píxel vertical, pitch limitado 0,2–1,05 rad y distancia 4–12 m. El seguimiento suaviza sin alterar física.

Resultados de aceleración, frenado, salto y articulaciones en H1_VALIDATION.md. Pendiente validar sensación de peso, balance y recuperación con el usuario.

## Ajuste H1: giros y salto (2026-12-28)

A partir del primer feedback humano se sustituye el giro visual parcial por giro físico del torso mediante torque PD: respuesta 90 N·m/rad, amortiguación 28 N·m·s/rad y límite 90 N·m. Se usa error angular por el recorrido corto; brazos, piernas y cara comparten orientación física. El giro no controla el torso mientras tiene prioridad un impacto o durante derribo/recuperación. No se bloquean rotaciones ni se borra knockback.

El salto objetivo actual es 1,1 m, con gravedad efectiva ×1,4 durante salto voluntario. Esa aceleración se añade como fuerza al torso y a cada extremidad; se desactiva al aterrizar, reiniciar o recibir un impacto. La gravedad global se mantiene en −9,81 m/s². Los nuevos parámetros se validan y exponen en F2; presets v1 antiguos reciben por defecto los nuevos campos aditivos.

Medido: 0,783 s de vuelo y 1,060 m de elevación, frente a 1,067 s y 1,435 m previos. Protocolo y límites en H1_VALIDATION.md. Pendiente que el usuario vuelva a probar la sensación.

## H1 — movimiento visual entre ticks (2026-12-28)

El temblor reportado al avanzar se aborda interpolando la presentación de torso/extremidades y dando esa misma posición a la cámara. La física y sus parámetros no cambian; existe hasta un tick (16,7 ms) de latencia visual. Reinicios y pausas descartan el historial. Pruebas y límites en H1_VALIDATION.md.

## Bots y entrenamiento H2 (2026-12-28)

El personaje conserva los parámetros aceptados de H1. Humanos y bots comparten fuerzas, velocidad, masa, equilibrio, salto y ragdoll, incluyendo ajustes locales del panel. Los bots no usan habilidades todavía.

| Parámetro H2              | Valor inicial                                                   |
| ------------------------- | --------------------------------------------------------------- |
| Cantidad de bots          | 0–3, menú sugiere 3                                             |
| Decisiones                | 8 Hz nominales; 8 ticks de intervalo a 60 Hz = 7,5 Hz efectivos |
| Reacción                  | 0,2 s, rango 0–1 s                                              |
| Agresividad               | 0,65, rango 0–1                                                 |
| Margen de borde           | 2,2 m, rango 1,5–4 m                                            |
| Predicción de borde       | posición + velocidad × 0,4 s                                    |
| Sonda de suelo al avanzar | 1,2 m                                                           |
| Semilla                   | 1337; modifica lado de rodeo sin modificar atributos físicos    |
| Kill plane / respawn      | Y=−8 m / 3 s                                                    |

Estados IA: Idle, Chase, Orbit, AvoidEdge, Recover, Respawning. Objetivo: participante vivo más cercano; empate por ID. Cerca del objetivo, rodeo y separación para reducir amontonamiento. Recuperación/derribo limpian órdenes pendientes. No hay ventaja de reacción impuesta por masa o cooldown.

Menú Entrenamiento inicia/reinicia sesión con la cantidad elegida; Escape abre selección y pausa la simulación. R reinicia todo el entrenamiento, incluidos bots, caídas y secuencias. Caer al vacío activa cuenta atrás y respawn automático. Los puntos seguros respetan suelo y separación según tamaño de cápsula. No hay puntos, fin de partida ni combate en H2.

F2 añade tabla de estados/targets y controles de IA. Aplicar física o bots reinicia a todos en condiciones compartidas. Ver H2_VALIDATION.md para resultados y playtest de tres minutos pendiente.

## Combate H3 y tuning actual (2026-12-28)

Los cuatro movimientos quedan implementados según la tabla inicial, con los valores exactos y rangos en packages/shared/src/combat.ts. F2 permite ajustarlos por igual para humano/bots y reinicia el entrenamiento.

Chorro: 4 m, 720 N a referencia 60 kg, máximo 2 s, cooldown 2 s al terminar y movilidad 45 %. Vómito: 2,5 m, semiángulo 0,75 rad, preparación 0,25 s, stun 0,8 s, inmunidad posterior 0,9 s, cooldown 4 s desde preparación e impulso 120 N·s. Trampa: preparación 0,4 s, vida 15 s, cooldown 6 s desde preparación, dos por dueño, radio 0,55 m, armado 0,4 s y gracia propia 1 s. Se coloca detrás, a radio del personaje + radio de trampa + 0,25 m, para no activar por permanecer quieto. Fuera de la gracia el dueño también puede pisarla.

Peo: impulso equivalente a añadir 8 m/s al conjunto, cooldown 3 s, radio 2 m y empuje radial 240 N·s. Una carga aérea hasta aterrizar, sin invulnerabilidad. Distancia máxima medida desde reposo en suelo libre: 4,042 m; puede variar al mantener movimiento, saltar o recibir impactos.

Controles H3: clic izquierdo/E mantenido chorro; derecho/V vómito; Q trampa; Shift peo. El cursor apunta sobre el plano del personaje. Cámara con botón central arrastrado o Alt + izquierdo; rueda para zoom. Se conserva WASD, Espacio, R, Escape y F2. Las habilidades no se activan escribiendo en UI y se liberan al perder foco/cancelar puntero.

Oclusión estática por raycasts para chorro, cono y empuje radial; CCD para dash. El stun cancela canales/preparaciones y existe una ventana sin aturdimiento incluso al repetir vómitos con cooldown muy reducido. No son valores de balance aprobados por playtest; ver H3_VALIDATION.md.

## Orine visual con caída (2026-12-28)

El efecto del chorro ahora es balístico y puramente visual. Parámetros en apps/client/src/rendering/liquid/model.ts: 190 paquetes/s, gravedad 13,5 m/s², velocidad base 7,8 m/s, elevación 2,4 m/s y radio 0,018 m con variación de presión. Gotas y salpicaduras conservan movimiento propio y expiran en un pool limitado.

No cambia el empuje de 720 N, alcance lógico de 4 m, cooldown, objetivos ni reglas de oclusión. No se añaden charcos persistentes ni interacción nueva. La balística cosmética no sustituye la traza autoritativa de combate. Ver H3_VALIDATION.md para contactos visuales, pruebas y límites.

## Vómito viscoso (2026-12-28)

Clic derecho o V emite ahora una ráfaga visual desde la boca con grumos, filamentos, caída y salpicaduras. Las manchas desaparecen en 1,1 s y no son trampas. Se mantienen preparación, cono, alcance, stun e inmunidad de H3. El orine conserva su acabado aprobado.

La revisión tubular usa dispersión circular estrecha y lleva trozos de comida naranjas, beige y verdes. Rebotan con pérdida de energía, quedan en reposo y se reducen durante los últimos 0,8 s de una vida de 4,5 s. Son restos visuales, sin colisión de gameplay; fuera de la plataforma caen al vacío. Pausa, respawn y reinicio limpian o congelan los restos según corresponda.

## Fart VFX Lab independiente (2026-12-28)

Entrada ?lab=fart: WASD/flechas, Espacio y Shift; jugador y tres dummies físicos, diez cajas, plataformas de tres alturas y bordes abiertos. Anticipación 0,18 s, impulso inicial 460 N·s, componente vertical 10 %, knockback 420 N·s con radio 3,5 m/falloff cuadrático y cooldown 1,7 s. Un dash aéreo hasta aterrizar, configurable. No cambia el peo del entrenamiento normal. El panel aplica cambios en vivo y permite ráfagas de cuatro, repetición, dos cámaras y presets. Ver FART_VFX_LAB.md para configuración visual y límites.

## H4 — Arena vertical y agarre

Escenario por defecto de tres alturas (0, 2,5 y 5 m), con rampas, barra giratoria, trampolín y hielo. Puede volver a elegirse la plataforma plana desde el menú. El juego normal mantiene ocultos los parámetros de impulso. Caer a un piso inferior no elimina; cruzar Y=−8 genera un único KO y respawn seguro tras tres segundos. El último impacto hostil de la misma vida acredita el KO si ocurrió en los últimos seis segundos.

Al descender cerca de una cara exterior se puede quedar colgado. Hay que aguantar tres segundos; después Espacio impulsa hacia arriba y hacia dentro. No hay cuenta atrás; solo «Espacio para subir» cuando está habilitado. Meao, vómito y trampa de caca pueden soltar el agarre. No se puede usar habilidades mientras se está colgado. No se añade caca arrojadiza. Peligros, agarre, subida y rutas requieren playtest humano; ver H4_VALIDATION.md para unidades, pruebas y límites.

### Cámara detrás y agilidad

A petición del usuario: cámara detrás del movimiento con seguimiento suave, mirada manual central/Alt + izquierdo, rueda para distancia y C/botón para recentrar. El apuntado no arrastra la cámara. Saltos suavizan la altura y el agarre mantiene el borde en cuadro; el terreno que tapa al personaje se vuelve temporalmente transparente. Mantener una combinación de movimiento conserva su referencia para evitar círculos al seguir la cámara.

Velocidad 6,5 m/s y aceleración máxima 30 m/s², compartidas con bots. Respuesta de movimiento 7 s⁻¹; frenado, salto e impulsos de combate sin cambios de configuración. El mayor frenado máximo acorta ligeramente el dash medido a ≈3,66 m desde reposo. Ver H4_VALIDATION.md para mediciones y límites.

### Revisión posterior: órbita manual y Q/E/R/Shift

El usuario rechaza el giro al retroceder y elige cámara con botón derecho. Se elimina el giro automático por dirección de movimiento: el ángulo elegido permanece al avanzar, retroceder, desplazarse lateralmente y después de soltar el ratón. C recentra por petición explícita. WASD vuelve a tomar la orientación actual de cámara en cada lectura, sin fijar el marco por combinación. Habilidades Q/E/R/Shift; R deja de reiniciar y el izquierdo del escenario no dispara. El HUD y el laboratorio reflejan estas asignaciones. La velocidad y las reglas físicas se mantienen.

Revisión inmediata del usuario: Q/E/R pasan a seleccionar y el izquierdo ejecuta la selección; Shift mantiene el peo directo. El HUD destaca la habilidad equipada y muestra la instrucción de clic. Al comenzar no hay selección. Se puede seleccionar durante cooldown sin reiniciarlo. Cambiar selección, empezar a orbitar, perder foco o cancelar puntero detiene el disparo mantenido; hace falta un nuevo clic para volver a usarlo. La selección persiste al pausar/resetear, pero no quedan disparos pendientes.

### Arena ampliada con huecos

A petición del usuario, la base pasa a 32 × 32 m y se eliminan todas las rampas/descansos. Se conservan las plataformas elevadas, accesibles mediante salto y agarre. Cuatro huecos interiores de 4 × 6 o 6 × 4 m llevan al vacío; sus bordes también permiten colgarse y recuperarse tras tres segundos. Hay caminos alrededor. Bots y spawns consideran el suelo real y los márgenes de los huecos. Se reubican hielo y trampolín; no cambian habilidades, cámara, velocidad ni condiciones de KO.

### Ocultar interfaz conservando habilidades

H o el botón Ocultar UI ocultan cabecera, ayuda, acciones, estado, participantes, KOs, indicación de agarre, panel de física y pie. Las habilidades con selección/cooldowns/estado siguen visibles y utilizables. Un botón pequeño Mostrar UI permite restaurar, igual que H. El menú siempre se puede abrir con Escape y se muestra completo; al volver se conserva la preferencia de ocultación de esa sesión. H no actúa al escribir en formularios ni con Ctrl/Alt/Meta. No pausa ni modifica la simulación.

## Revisión H4: peso y caída

Valores vigentes: gravedad -16 m/s², aceleración 24 m/s² y control aéreo 0,1; velocidad nominal 6,5 m/s, fricción 0,15 y damping lineal 0,1 conservados. Salto configurado de 1,1 m, escala 1,4: medición de 1,06 m y 0,62 s frente a 0,78 s anteriores. Control lateral tras diez ticks de salto: 0,37 frente a 0,93 m/s. Frenado desde carrera: 0,80 m / 0,38 s.

El equilibrio escala fuerza y límite por gravedad/9,81 y damping por su raíz. Subida de bordes y trampolín derivan impulsos de gravedad para preservar altura; la subida ajusta impulso interior y retraso. Bots saltan a menos de 1,5 m del waypoint para alcanzar el borde con el arco más corto. Los impactos externos caen más rápido; partículas cosméticas independientes.

## Revisión H4: respuesta y tolerancia del salto

Respuesta de movimiento 9 s⁻¹ (antes 7), freno al invertir dirección ×1,25 sobre la aceleración limitada, solo en suelo sin gracia de impacto. Velocidad 6,5 m/s, aceleración base 24 m/s², gravedad -16 y control aéreo 0,1 conservados. Al soltar se mantiene frenado 8 s⁻¹, sin borrar velocidad. Hielo y movilidad reducida conservan sus multiplicadores.

Margen de salto tras borde 0,10 s y memoria de pulsación previa al aterrizaje 0,12 s. Cada salto consume ambos; no se permite segundo salto aéreo. Caídas desde el spawn no generan margen sin apoyo previo. Stun, estados sin control, impactos y reset limpian la memoria; subir desde agarre sigue requiriendo una pulsación tras los tres segundos. Los cuatro parámetros nuevos se validan y exponen en F2 con unidades. Presets v1 anteriores reciben los valores por defecto.

## Revisión H4: alcance del meao

Alcance vigente del chorro: 6 m (antes 4 m), compartido por humanos y bots. Se conservan empuje, anchura, movilidad, duración y cooldown. El líquido visual adapta su velocidad al rango desde la configuración de combate y conserva gravedad y salpicaduras; paredes siguen bloqueando el ataque y las gotas.

## H4: mojón en la cabeza y rebote

R selecciona Cagar. En suelo, clic conserva la trampa; en el aire, solo mientras desciende, ejecuta un golpe vertical corto hacia una cabeza. Radio horizontal 0,75 m, caída máxima 1,6 m desde la salida del cuerpo y tolerancia de contacto 0,12 m. El jugador debe estar encima: no hay guiado ni tiro horizontal. Se elige una sola cabeza elegible y las superficies sólidas bloquean el ataque.

Acierto: impulso descendente 160 N·s, torque de derribo, stun 0,65 s y protección posterior de stun compartida. El atacante recibe un impulso de salto de altura configurada 1,2 m, conservando movimiento horizontal. No hay teletransporte ni reinicio del dash aéreo. Un colgado pierde el soporte y recibe además empuje hacia fuera del borde; el golpe registra al atacante en el sistema de KOs.

Comparte cooldown de caca (6 s), también al fallar; una tentativa aérea por aterrizaje, sin rebote al fallar. Víctimas caídas, recuperándose, reapareciendo o con protección de stun no pueden usarse para encadenar rebotes. Atacante aturdido, colgado, derribado o preparando otra habilidad no puede activarlo. Los bots emiten la misma acción cuando están encima de un objetivo. Los cinco parámetros nuevos están en F2; el mojón queda sobre la cabeza 2,5 s como señal cosmética y desaparece al respawn/reset.

### Balance: solo al caer

La variante aérea exige velocidad vertical inferior a -0,1 m/s; se excluye el instante de ápice para evitar ruido físico. Un clic subiendo o cerca del ápice no consume cooldown ni tentativa y no queda pendiente: hay que pulsar de nuevo al caer. El HUD muestra espera a caer / cayendo y los bots respetan el mismo umbral. En suelo la trampa conserva su uso normal. No se añaden preparación ni protección nuevas en esta revisión.

## Revisión vigente: R armada y rebote dirigible

R seleccionada arma el mojón automáticamente: basta caer sobre una cabeza, sin clic ni mantener la tecla. Cambiar a Q/E lo desarma. La entrada compartida headPoopArmed expresa esta selección; trapPressed queda solo para trampa terrestre. Se conserva el descenso mínimo de 0,1 m/s, pero la proximidad vertical pasa a 0,6 m desde la salida para aproximar el contacto sobre la cabeza. Se conserva radio horizontal 0,75 m, bloqueo por suelo/techo y validación de víctima.

Solo un acierto consume cooldown de caca e intento aéreo y concede rebote. Caer sin cabeza debajo no consume nada ni genera un mojón cosmético. Se mantienen una bonificación por vuelo, cooldown compartido 6 s, derribo y vulnerabilidad de los colgados.

El segundo salto tiene control aéreo dirigido 0,65 frente a 0,1 del salto normal, solo al pulsar movimiento. WASD cambia rumbo con fuerzas limitadas; al soltar conserva inercia. El refuerzo termina al aterrizar, recibir impulso externo, agarrarse o reiniciar. No rearma dash ni concede otro salto libre. Parámetro Control del rebote en F2, compatible con presets previos. Esta revisión sustituye el clic aéreo y el gasto al fallar de las propuestas anteriores.

### Restauración visual del peo en arena

Shift y el botón Peo muestran explosión gaseosa, chorro, estela, onda 3D, líneas y deformación corporal del módulo Fart VFX Lab, también para bots. El adaptador solo responde a eventos de dash efectivo: no cambia impulso, cooldown ni habilidades de caca. Pausa congela emisión/partículas y reset/respawn las limpia. La cámara conserva su comportamiento manual.

## Correcciones tras la partida: movimiento, recuperación y claridad

Al caminar, el personaje se orienta por WASD/flechas aunque exista un cursor de apuntado anterior. El apuntado prevalece solo al usar/preparar orine o vómito; CombatSystem comunica ese estado al controlador. El movimiento hacia atrás deja de mantener por defecto al personaje mirando hacia delante. La cámara continúa manual.

Estados de derribo, recuperación, agarre y respawn se muestran dentro de CombatHud, visible también con H; las habilidades no se anuncian listas cuando no se pueden usar. El aviso Espacio para subir vive en ese HUD y no añade cuenta atrás. Seleccionar una habilidad sigue permitido para preparar la próxima acción.

Derribo nominal 0,7 s y recuperación nominal 0,65 s. La recuperación tolera 0,18 s de pérdida de apoyo, aumenta temporalmente equilibrio/límite de torque ×1,35 y aplica una fuerza lateral acotada de separación de paredes cuando está apoyado y sin impulso reciente. Tras el tiempo de recuperación más 1 s sobre suelo se devuelve control con 0,6 s de asistencia para evitar reiniciar el ciclo por inclinación residual. Golpes enemigos nuevos siguen pudiendo derribar; no hay teletransporte ni asignación de velocidad para levantarse.

Los agujeros laterales empiezan en X=±7 en vez de ±6: pasan de 4 a 3 m de ancho y dejan 2 m entre hueco y plataforma central. Los puntos base de navegación se centran en ±6. Agujeros norte/sur, tamaño exterior y alturas conservados.

Durante respawn la cámara mantiene la última referencia visible de la caída, sin ir al centro ni perder órbita. La reaparición tiene transición de posición de aproximadamente un segundo; C y reinicio explícito conservan sus funciones.

Bots deciden combate y movimiento en la misma decisión aunque exista waypoint, respetan los rangos vigentes y comprueban todo el tramo del dash. Conservan pasos deliberados de salto/agarre al cambiar de altura y pueden solicitar salto ofensivo cerca de una cabeza.

R muestra un anillo discreto sobre una cabeza dentro de la ventana geométrica; no cambia potencia, cooldown ni límite de rebote. Shift explícito tiene prioridad sobre el golpe automático de R. El peo propio conserva el estado de salto/rebote; un impacto enemigo lo cancela. El rebote mantiene su dirección por fuerzas al combinarlo con peo. Cursor en cruz para orine/vómito y mano solo al orbitar.

Estos ajustes están implementados y pendientes de pruebas de juego por petición del usuario. Los tiempos son valores configurados, no nuevas mediciones de playtest.

## Arena abierta sin cubos centrales

A petición del usuario se eliminan middle y summit: centro transitable a Y=0, sin plataformas elevadas, colliders ni agarres superiores. Barra y pivote bajan a suelo (centro de barra Y=0,42), spawns elevados a Y=1,4 y grafo solo a nivel base. Se conservan cuatro huecos, bordes/agarres reales, hielo y trampolín. El menú pasa a Arena abierta; el identificador interno de opción vertical se conserva por compatibilidad. El laboratorio de peo independiente no cambia.
