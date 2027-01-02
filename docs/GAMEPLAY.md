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
| Cagar     | preparación 0,4 s, duración 15 s, cooldown 6 s, máximo 2 trampas por jugador                             | colocar sobre suelo válido; trigger de un solo uso, atrapa 2 s de pie; evitar activación instantánea propia, limpiar al expirar         |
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

Peo: impulso equivalente a añadir 8 m/s al conjunto, cooldown 3 s, radio 2 m y empuje radial 500 N·s (240 hasta el 2026-12-31; desplaza unos 3,6 m a un rival quieto en suelo plano, antes 1,3 m). Una carga aérea hasta aterrizar, sin invulnerabilidad. Distancia máxima medida desde reposo en suelo libre: 4,042 m; puede variar al mantener movimiento, saltar o recibir impactos.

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

Al descender cerca de una cara exterior se puede quedar colgado. Hay que aguantar medio segundo (LEDGE_CLIMB_WAIT); después Espacio impulsa hacia arriba y hacia dentro. Pulsarlo antes también vale: sube al cumplirse la espera. No hay cuenta atrás; solo «Espacio para subir» cuando está habilitado. Meao, vómito y trampa de caca pueden soltar el agarre. No se puede usar habilidades mientras se está colgado. No se añade caca arrojadiza. Peligros, agarre, subida y rutas requieren playtest humano; ver H4_VALIDATION.md para unidades, pruebas y límites.

### Cámara detrás y agilidad

A petición del usuario: cámara detrás del movimiento con seguimiento suave, mirada manual central/Alt + izquierdo, rueda para distancia y C/botón para recentrar. El apuntado no arrastra la cámara. Saltos suavizan la altura y el agarre mantiene el borde en cuadro; el terreno que tapa al personaje se vuelve temporalmente transparente. Mantener una combinación de movimiento conserva su referencia para evitar círculos al seguir la cámara.

Velocidad 6,5 m/s y aceleración máxima 30 m/s², compartidas con bots. Respuesta de movimiento 7 s⁻¹; frenado, salto e impulsos de combate sin cambios de configuración. El mayor frenado máximo acorta ligeramente el dash medido a ≈3,66 m desde reposo. Ver H4_VALIDATION.md para mediciones y límites.

### Revisión posterior: órbita manual y Q/E/R/Shift

El usuario rechaza el giro al retroceder y elige cámara con botón derecho. Se elimina el giro automático por dirección de movimiento: el ángulo elegido permanece al avanzar, retroceder, desplazarse lateralmente y después de soltar el ratón. C recentra por petición explícita. WASD vuelve a tomar la orientación actual de cámara en cada lectura, sin fijar el marco por combinación. Habilidades Q/E/R/Shift; R deja de reiniciar y el izquierdo del escenario no dispara. El HUD y el laboratorio reflejan estas asignaciones. La velocidad y las reglas físicas se mantienen.

Revisión inmediata del usuario: Q/E/R pasan a seleccionar y el izquierdo ejecuta la selección; Shift mantiene el peo directo. El HUD destaca la habilidad equipada y muestra la instrucción de clic. Al comenzar no hay selección. Se puede seleccionar durante cooldown sin reiniciarlo. Cambiar selección, empezar a orbitar, perder foco o cancelar puntero detiene el disparo mantenido; hace falta un nuevo clic para volver a usarlo. La selección persiste al pausar/resetear, pero no quedan disparos pendientes.

### Arena ampliada con huecos

A petición del usuario, la base pasa a 32 × 32 m y se eliminan todas las rampas/descansos. Se conservan las plataformas elevadas, accesibles mediante salto y agarre. Cuatro huecos interiores de 4 × 6 o 6 × 4 m llevan al vacío; sus bordes también permiten colgarse y recuperarse tras medio segundo. Hay caminos alrededor. Bots y spawns consideran el suelo real y los márgenes de los huecos. Se reubican hielo y trampolín; no cambian habilidades, cámara, velocidad ni condiciones de KO.

### Ocultar interfaz conservando habilidades

H o el botón Ocultar UI ocultan cabecera, ayuda, acciones, estado, participantes, KOs, indicación de agarre, panel de física y pie. Las habilidades con selección/cooldowns/estado siguen visibles y utilizables. Un botón pequeño Mostrar UI permite restaurar, igual que H. El menú siempre se puede abrir con Escape y se muestra completo; al volver se conserva la preferencia de ocultación de esa sesión. H no actúa al escribir en formularios ni con Ctrl/Alt/Meta. No pausa ni modifica la simulación.

## Revisión H4: peso y caída

Valores vigentes: gravedad -16 m/s², aceleración 24 m/s² y control aéreo 0,1; velocidad nominal 6,5 m/s, fricción 0,15 y damping lineal 0,1 conservados. Salto configurado de 1,1 m, escala 1,4: medición de 1,06 m y 0,62 s frente a 0,78 s anteriores. Control lateral tras diez ticks de salto: 0,37 frente a 0,93 m/s. Frenado desde carrera: 0,80 m / 0,38 s.

El equilibrio escala fuerza y límite por gravedad/9,81 y damping por su raíz. Subida de bordes y trampolín derivan impulsos de gravedad para preservar altura; la subida ajusta impulso interior y retraso. Bots saltan a menos de 1,5 m del waypoint para alcanzar el borde con el arco más corto. Los impactos externos caen más rápido; partículas cosméticas independientes.

## Revisión H4: respuesta y tolerancia del salto

Respuesta de movimiento 9 s⁻¹ (antes 7), freno al invertir dirección ×1,25 sobre la aceleración limitada, solo en suelo sin gracia de impacto. Velocidad 6,5 m/s, aceleración base 24 m/s², gravedad -16 y control aéreo 0,1 conservados. Al soltar se mantiene frenado 8 s⁻¹, sin borrar velocidad. Hielo y movilidad reducida conservan sus multiplicadores.

Margen de salto tras borde 0,10 s y memoria de pulsación previa al aterrizaje 0,12 s. Cada salto consume ambos; no se permite segundo salto aéreo. Caídas desde el spawn no generan margen sin apoyo previo. Stun, estados sin control, impactos y reset limpian la memoria; subir desde agarre sigue requiriendo una pulsación, válida desde que se está colgado. Los cuatro parámetros nuevos se validan y exponen en F2 con unidades. Presets v1 anteriores reciben los valores por defecto.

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

## Animación procedural y arreglos de intención

El dash toma dirección de movimiento del tick normalizada (WASD/flechas); sin movimiento usa facing. No espera al giro físico del torso ni cambia posición por teletransporte. La misma función dashDirection resuelve dirección en autoridad y comprobación de suelo de bots. El gas del peo se orienta contra la dirección confirmada del evento, aunque el cuerpo aún esté girando.

Las trampas no vuelven a derribar víctimas que siguen downed/recovering o con protección breve. Al recuperar apoyo y salir del derribo se aplica protección existente stunImmunity (0,9 s por defecto), también usada por vómito/mojón. No protege de empuje continuo de orine o knockback normal del dash. La trampa no se consume por pasar sobre una víctima protegida.

La IA puede aproximarse para un salto de cabeza desde su órbita cuando el cooldown de caca está disponible, con una ventana táctica y comprobación de suelo; ya no exige una distancia a la que su separación habitual impedía llegar. No se aumenta alcance ni fuerza de R. La facilidad de acertar con humano sigue pendiente de playtest.

Animación visual por estados: respiración mínima en reposo; pasos alternados y balanceo ligados a velocidad; compresión inmediata de despegue sin retrasar salto físico, extensión ascendente, brazos abiertos al caer, compresión de aterrizaje y recuperación; poses de orine, preparación/expulsión de vómito, cuclillas de caca, rebote y stun. El peo conserva su resorte de squash/stretch. Caído/derribado usa transforms del ragdoll, sin ciclo de caminata ni pose de ataque por encima. Agarre conserva manos ancladas.

Carrera: con velocidad frontal entre 3 y 5 m/s entra de forma gradual la pose de sprint (inclinación total de 0,75 rad, brazos hacia atrás, zancada bajo la cadera). No se aplica de lado, hacia atrás, en el aire, atacando, aturdido ni con las manos ocupadas. Solo presentación.

El perfil de gas de arena usa opacidad 0,36, vida 1,35 s y tamaño final 0,72, con desvanecimiento a menos de 3 m de cámara. El laboratorio independiente conserva su perfil y distorsión opcional; los líquidos no cambian.

### Meao con mayor empuje

peeAcceleration vigente 24 m/s² a referencia de 60 kg, antes 12: fuerza de 1.440 N frente a 720 N. Se conserva alcance 6 m, canal 2 s, cooldown 2 s, anchura y movilidad. No se anula control del objetivo ni se modifica el frenado: es una fuerza continua, compartida con bots.

## Gestos secundarios y agarre visual

La frenada inclina el cuerpo y abre brazos, el giro añade contrapeso y torsión. A menos de 0,8 m de un borde se muestra equilibrio visual sin frenar automáticamente. Los cambios bruscos de velocidad en estados de impacto producen reacción direccional breve; el dash propio queda excluido. El ragdoll mantiene sus transformaciones físicas.

Al colgar, las dos palmas se separan 0,40 m siguiendo la tangente del borde y permanecen sobre el apoyo, con brazos dirigidos desde los hombros. El esfuerzo mueve cuerpo/piernas sin desplazar las manos. Al subir aparece una recogida de piernas de 0,5 s. El rebote incorpora patada y torsión visual de 0,45 s, conservando el control del segundo salto.

Mejillas durante preparación de vómito/caca, alivio tras orine, celebración breve al aumentar KOs y reacción de respawn. Son gestos interrumpibles: no bloquean ataques, movimiento o salto. Ningún parámetro físico se modifica en esta tarea.

## Prueba de carga local: doce bots

Solo para la prueba autorizada: ?stress=12 en servidor de desarrollo permite elegir doce bots (más el humano). Se conservan reglas, fuerzas, cooldowns y comportamiento de IA. Se calculan colisiones entre todos los participantes y se amplían los puntos de aparición sobre el mismo suelo. El menú normal y el build de distribución conservan 0–3 bots. No constituye balance validado para trece participantes.

## Doce bots permanentes y peligros activos

El usuario pide conservar doce bots como valor normal: DEFAULT_TRAINING.bots=12 y menú con doce seleccionados al abrir/volver. Se retira la condición de desarrollo/stressTest; las cantidades reducidas siguen disponibles para pruebas. Límite validado 0–12; trece cuerpos articulados de personaje con grupos de colisión cruzados. Puntos de aparición adicionales separados y fuera de peligros; dos pads originales se mueven al ampliar el barrido de la hélice.

Cuatro placas direccionales: centros (±5, ±5) m, radio 0,95 m, velocidad horizontal objetivo 8 m/s y vertical 4,6 m/s, pausa 1,1 s por actor. Flechas indican dirección hacia los agujeros laterales. Se activa en contacto bajo con la placa, no al pasar saltando por encima. Impulso horizontal máximo 800 N·s y vertical 450 N·s; se conserva velocidad perpendicular y no se escribe posición.

Hélice: longitud total 6 m (antes 2,3), radio de sección 0,20 m, altura central 0,65 m, velocidad angular 3,2 rad/s (antes 1,8). Contacto cercano aplica impulso tangencial hasta velocidad proyectada objetivo 7,5 m/s, elevación 2,2 m/s y derribo. Impulsos limitados a 700/200 N·s horizontal/vertical; bloqueo 0,9 s por actor. El collider cinemático sigue resolviendo contacto real. Placas/hélice comparten un bloqueo de peligro por actor para evitar acumulación cada frame; trampolín original conserva su bloqueo propio.

Navegación directa, consulta de peligro y elección de respawn usan arenaHazardAt compartida. No se cambian habilidades, gravedad, controles ni contador de partida. El balance de trece actores con estos peligros queda pendiente de prueba humana.

## Partida local por rondas

Lobby con doce bots por defecto y configuración de 1–9 rondas, 30–600 segundos enteros por ronda. Valores iniciales: tres rondas de 120 s. La selección se valida en cliente y simulación. Sin temporizador de pared: el reloj cuenta ticks físicos y se detiene con pausa, pestaña oculta o lobby.

Cada KO atribuido vale un punto. Clasificación por KOs acumulados en todas las rondas, luego menos caídas; igualdad completa comparte puesto. El orden estable del lobby solo ordena visualmente los empatados. Al llegar a cero se congela la simulación antes de que entren más golpes o KOs. Las caídas pendientes que aún no alcanzaron el plano de muerte no se completan fuera del tiempo.

Entre rondas se muestra clasificación y botón Siguiente ronda. Al continuar, se reinician vidas, cuerpos, trampas, cooldowns, peligros y puntuación de la ronda; se conservan totales y configuración. La partida termina al completar todas las rondas. Podio de los tres primeros puestos visuales: primero baila, segundo salta y tercero respira en idle. Los empates se indican explícitamente y no se resuelven por el orden decorativo del podio. Menos de tres participantes solo ocupa sus plazas reales. Revancha conserva parámetros y reinicia rondas, puntuación, vidas y habilidades.

Durante la partida se ven por defecto habilidades, tiempo y ronda. H muestra/oculta datos auxiliares de física, posiciones, participantes y controles del laboratorio. Tab mantenido abre el marcador y al soltarlo se cierra; también hay botón. El marcador no pausa el combate. No secuestrar Tab al editar campos del lobby. Fin de ronda/partida conserva controles de navegación por teclado.

Respawn predeterminado de 2 s, antes 3. Conserva selección de aparición segura fuera de enemigos/peligros/trampas. Mientras cae y reaparece el humano, la cámara abre encuadre hacia suelo de arena en vez de seguir el vacío; vuelve al personaje suavemente y conserva yaw manual. No se añaden inmunidades ni modificaciones de fuerzas del combate.

Agarre: el punto cinemático comienza en el anclaje superior real del torso inclinado y se acerca al borde a velocidad máxima de 3 m/s, evitando corrección posicional instantánea por crear un joint desalineado. Se rechaza captura a velocidades totales superiores a 16 m/s. Espera de 0,5 s para subir y vulnerabilidad a ataques conservadas; sin cuenta atrás. El torso sigue dinámico, sin teletransporte o asignación de velocidad para agarrar.

## Sala P2P inicial

Modo local conserva doce bots por defecto. Crear sala cambia a dos humanos y permite 0–2 bots; anfitrión configura mapa/rondas/duración e inicia. Invitado une mediante código de seis caracteres y recibe parámetros; no puede cambiar física, pausar, reiniciar, avanzar ronda ni ordenar revancha. El anfitrión publica todas esas transiciones y decide física, impactos, KOs y respawns.

Entradas remotas a 30 Hz, snapshots a 20 Hz, simulación del anfitrión a 60 Hz. Se libera entrada tras 250 ms sin controles nuevos; acciones discretas consumidas una vez y paquetes previos a revancha descartados por epoch. Invitado interpola estados y reproduce efectos localmente; no se transmiten partículas. Sin predicción en esta primera versión, la respuesta remota tendrá latencia de red.

Escape del invitado abre su menú y deja de enviar controles; puede volver a la partida. Escape del anfitrión devuelve ambos al lobby de sala y congela la partida. Si cualquiera sale o se pierde la conexión, se cierra la sala y se vuelve al lobby normal; no hay migración/reconexión. Si el host oculta la pestaña, la simulación se pausa; una suspensión larga puede cerrar la conexión por heartbeat. No se añade lobby público, cuentas ni matchmaking.

## Cámara libre con ratón: primera revisión de controles

Autorizado primero el cambio de cámara, sin aplicar todavía vómito cargado, nuevas asignaciones de ataques, cambios del dash o retirada de caca aérea. Red/crossplay y modo El Botín permanecen en standby.

Un clic izquierdo sobre escenario captura el mouse mediante Pointer Lock; ese clic no ataca. Movimiento del ratón orbita sin botones y sin límites del cursor. Escape libera cursor y abre lobby; H libera cursor para consultar auxiliares sin abandonar partida. Volver a capturar requiere otro clic sobre escenario. Pausa, resultados y salida liberan cursor/entradas, y los listeners se limpian con la escena.

WASD conserva movimiento relativo al yaw actual de cámara, no a la inclinación vertical. La cámara no cambia yaw por caminar, retroceder, golpes o bamboleo; C recentra explícitamente. Durante captura, las habilidades apuntan en la dirección horizontal de la mira central. El cuerpo gira según las reglas físicas actuales y no se transforma por root motion.

Zoom de juego: 6,5 m inicial, rango 5–8 m, objetivo por rueda limitado por evento y acercamiento exponencial de 12 s⁻¹. No modifica yaw, pitch ni FOV. Pitch manual limitado a 0,20–1,05 rad. Se conserva seguimiento amortiguado y encuadre de respawn existente, que abre temporalmente la vista a 13 m durante muerte; no es zoom de juego seleccionable. Laboratorio independiente mantiene controles orbitales anteriores y su rango de rueda.

## Reparación de acceso a cámara y disparo

El usuario informa que no puede girar ni disparar. Se elimina la dependencia exclusiva de Pointer Lock: al iniciar desde el lobby se solicita captura automáticamente sobre la vista nueva. Si el navegador la rechaza o no implementa la API, se activa modo alternativo de mouse libre dentro del canvas, conservando apuntado central y ataques Q/E/R + clic. En modo normal, la recaptura manual sigue consumiendo el clic inicial para no atacar por accidente.

La UI distingue captura de modo alternativo y muestra retícula en ambos. El fallback no permite giro ilimitado fuera de los bordes de la ventana: es recuperación de compatibilidad, no sustituto equivalente de Pointer Lock. H/menú siguen siendo accesibles y los errores de permiso se manejan sin bloquear el juego. No se cambian asignación ni balance de habilidades.

## Captura al cambiar de ventana

Usuario solicita confinar mouse salvo Alt+Tab. Se usa Pointer Lock mientras la ventana de juego tiene foco; no se intercepta Alt+Tab ni se cambia el sistema operativo. Blur libera captura, limpia controles y detiene avance local hasta recuperar foco. Perder captura por salir de la ventana no abre lobby. Al volver se exige un clic de recaptura, consumido sin ataque; el navegador requiere gesto de usuario. Escape sigue liberando/abriendo menú y H/F2 permiten interfaz auxiliar.

Si el navegador rechaza Pointer Lock, el fallback permite cámara/disparos dentro del canvas pero no puede confinar cursor por fuera de las capacidades del navegador. El fallback se desactiva al perder foco para ofrecer recaptura segura al volver. No se afirma confinamiento nativo de un cursor visible en un rectángulo: en web se captura y oculta el cursor para obtener movimiento relativo ilimitado.

### Revision de empuje y carga (pendiente de balance humano)

- Meao: 24 a 42 m/s2 equivalentes a 60 kg (+75%); conserva alcance 6 m y cooldown 2 s.
- Vomito: E selecciona, mantener clic carga en 1.2 s, soltar dispara tras 0.25 s. Alcance 3 a 6 m e impulso 200 a 500 N s; movilidad 35%, cooldown 4 s desde liberacion. Barra visible bajo el estado de habilidades. Bots conservan disparo rapido. VFX recibe alcance confirmado.
- Mierda: derribo con impulso horizontal 160 N s en direccion del movimiento o hacia delante estando quieto; elimina impulso vertical de 40 N s.
- Validacion: 126 tests, lint, typecheck, build y prueba dirigida Chromium de carga/liberacion correctos. Sin nueva partida humana ni pruebas de red. Bundle grande preexistente.

## Greybox El Botin L1

Lobby local ofrece Arena abierta original, Plataforma de entrenamiento y El Botin - greybox. Nuevo mapa: 42 x 33.6 m, H=1.4 m; centro octogonal +0.7 m, estaciones N/S +1.4 m, cuatro repisas -2.1 m y retorno por rampas suaves. Cinco marcas de spawn, cinta/puente/brazo/descarga como reservas estaticas, sin mercancias ni entregas funcionales. Default 1 humano + 3 bots, 3 rondas de 90 s, respawn 3 s; exploracion usa aun scoring KO existente. Parametros de combate y locomocion intactos. Original conserva geometria y peligros. F6: gameplay/isometrica/superior/libre; inspector no dispara habilidades. [Configuracion y medidas](loot/BALANCE_CONFIG.md). Revision humana pendiente antes de L2.

## Giro hacia mira solamente al atacar

Seleccionar Q/E no cambia orientacion ni inicia apuntado. Sin ataque, el personaje mira hacia su movimiento, incluido retroceso. Al disparar el chorro o preparar/cargar vomito, prioriza la mira y utiliza giro fisico rapido. Al terminar, vuelve a seguir el movimiento.

Parametro aimTurnSpeed: multiplicador adimensional 1-3, default 2. Rigidez/limite de torque de yaw escalan con su cuadrado y amortiguacion con el multiplicador; no asigna rotacion ni elimina impulsos externos. F2 permite ajustarlo. Presets version 1 antiguos completan default. Test comparativo de giro 180 grados durante ataque: 1.05 s a 0.383 s hasta error menor de 10 grados.

## El Botin L2 - recoger y transportar

Hay una caca normal en el patio, sin puntuacion de entrega. F recoge dentro de 1.35 m con linea de vision; aviso contextual muestra objetivo valido. No recoge desde derribo, recuperacion, colgado, KO ni stun. Dos intentos simultaneos se resuelven por ID de actor estable; solo un portador.

La caca se sostiene sobre la cabeza con ambas manos. Conserva velocidad, salto y ataques. Impactos leves/stun no liberan por si solos; derribo, borde colgado y KO si. Libre: esfera de 1.5 kg, radio 0.25 m, rebote 0.3 y friccion 0.7, hereda movimiento del portador; velocidad acotada 10 m/s. Antiguo portador espera 0.5 s; otro jugador puede recoger de inmediato. No existe robo ni soltar voluntario.

Objeto accesible permanece sin caducidad, incluso en repisa inferior. Caida bajo kill plane o inaccesibilidad/penetracion confirmada 3 s reserva recuperacion 2 s antes de reaparecer en punto valido; si ocupado, espera. No son los spawns multiples ni los tiempos de dorada del GDD. Config en DEFAULT_LOOT/LOOT_FIELDS y F2 > Mercancia normal L2 (solo servidor de desarrollo). Sin L3 ni nuevas reglas de scoring.

## Inicio local El Botin: 3, 2, 1, YA

Al iniciar o reiniciar una ronda de El Botin desde el lobby, countdownSeconds=3 mantiene reloj y simulacion detenidos antes de arrancar. La sobreimpresion muestra 3,2,1 y YA durante 0.6 s con el juego activo. Las entradas pendientes del humano se descartan durante la espera. Parametro de sesion validado 0-5 s; sin match no se activa cuenta. Otras arenas y online conservan su inicio actual.

## Rampas transitables y bots atentos al objetivo

En apoyo inclinado real, el controlador normal refuerza equilibrio (slopeBalance=2, rango1-3, F2) para no derribarse solo al subir. No cambia velocidades, gravedad ni salto. La ayuda se desactiva durante impactos o estados sin control; pisar trampa de caca atrapa 2 s de pie, tambien en rampa. No protege contra empujones, vacio ni errores al salir del borde.

En El Botin, bots buscan caca libre, persiguen portador y procuran mantener espacio al transportar; conservan habilidades y reaccion normales. Si chocan y no avanzan0.3m en0.9s, evitan temporalmente esa conexion3s y buscan alternativa por grafo. Se valida recorrido por suelo/coberturas y conexion visible al nodo cercano. Sin entregas ni robo.

HUD auxiliar siempre oculto al comenzar/reiniciar/cambiar ronda/revancha aunque estuviera abierto con H. Skills y feedback esencial permanecen. Barra de carga no se muestra durante respawn o estados bloqueados. Ver docs/loot/RAMP_AI_FIX_VALIDATION.md.

## Entrega autorizada - ZIP P2P10 sin UI V3 (2026-12-29)

El usuario solicita pausar la integracion visual V3 y empaquetar la interfaz anterior para probar con amigos, maximo 10 humanos. Autoriza incluir servidor portatil. El Botin L2 debe funcionar en P2P. No se incorporan nuevas mecanicas ni cambios de fisica/combate.

- Hasta 10 humanos (anfitrion + nueve invitados), slots estables, entradas solo en lobby y bot en el mismo personaje cuando se desconecta un invitado. Capacidad online inicial 10; cada humano reemplaza un bot. Local conserva hasta 12 bots.
- Menu anterior con URL de senalizacion persistida, roster real y configuracion del anfitrion. HUD/podio conservados; auxiliares ocultos por defecto. UI V3 pendiente.
- Protocolo 2 incompatible con ZIP anteriores: todos deben usar esta version y el mismo servidor de salas.
- Windows: Servidor.cmd solo en un PC; todos abren Jugar.cmd (Jugar.exe alternativo), introducen ws://IP:8787/signal y comparten codigo. Incluye runtime y licencias, sin instalar Node.js. No modifica firewall/router ni despliega servicios.
- Internet exige conectividad al servidor (VPN compartida o puerto accesible). NAT restrictivo puede requerir TURN configurado; no se incluye un relay ni se afirma prueba entre redes reales.
- Ver docs/P2P10_PACKAGE_VALIDATION.md para resultados y limites. No marcar H5 aceptado ni continuar UI V3 sin retomar el encargo.

## Tirones locales con bots - diagnostico y correccion (2026-12-29)

Usuario vuelve a pausar UI V3 y reporta caidas repentinas de FPS/tirones de personajes en ZIP local con bots. No se atribuye a P2P. Se conserva menu anterior por defecto; V3 queda trabajo incompleto accesible solo con ?ui=v3 para retomarlo. ZIP/Drive anteriores conservados sin regenerar.

Busqueda de rutas reemplaza barrido de todas las aristas/ordenacion repetida por adyacencia cacheada de geometria inmutable y cola de prioridad, conservando desempates y costes dinamicos. Decisiones de bots distribuidas entre ticks; mismos Hz configurados y reaccion, desfase inicial maximo 7 ticks a 8 Hz. No cambia controlador fisico, fuerzas, salto, combate ni geometria. Bounding boxes de mallas preparadas una vez para rayos cosmeticos de liquidos.

Diagnostico corto con 12 bots en El Botin: p99 de step 26.47 -> 8.12 ms, maximo 34.58 -> 12.90 ms. No es garantia de FPS ni prueba humana; Chromium automatizado usa SwiftShader, no la GPU del usuario. Detalles y limites en docs/LOCAL_STUTTER_VALIDATION.md.

## El Botín — depositar

Con una caca recogida, entra a pie en el círculo de cualquiera de los dos inodoros. La entrega es automática, suma 5 puntos y repone la caca en el patio. Un KO válido suma 1 punto. Las entregas resuelven empates de puntaje.

## UI V3 - integracion autorizada (2026-12-30)

Retomada desde fc4d61d sincronizado con Git; entregas normales y puntuacion conservadas. Portada y asistente de cinco pasos V3 conectados a configuracion real y salas P2P de hasta diez humanos. Configuracion solo host, bots sustituidos/restaurados por slot y entrada solo en lobby. Hasta trece participantes totales. UI V3 pasa a ser predeterminada. HUD/Tab/podio y H oculto por defecto conservados; sin cambios de fisica/combate ni mercancias.

Previsualizaciones usan geometria real del juego. Audio no implementado aparece inactivo; reducir animaciones si persiste. Laboratorio Fart y diagnosticos conservados. Fuentes/paleta/arte del usuario; CSS solo .v3-menu. Referencias originales intactas. Ver docs/UI_V3_VALIDATION.md y plan actualizado. Pendiente revision humana; no ZIP, despliegue ni push nuevos.

## Respawn con margen de seguridad

La selección de respawn exige suelo con margen de 1,75 m frente a bordes y agujeros (antes 0,8 m en arenas), conservando distancia a otros personajes y peligros. La exclusión de cacas-trampa usa distancia horizontal: la altura inicial del respawn ya no permite reaparecer encima de una trampa. Incluye trampas aún sin armar. Si todos los puntos están ocupados, espera y reintenta; no fuerza un punto inseguro. No cambia la duración del respawn ni las habilidades.

## Hélice activa de El Botín

Tres aspas en la ubicación de la referencia (x = -13 alturas de personaje, z = 0), radio 2,2 m y centro a 0,45 m. FACTORY_ROTOR reúne dimensiones, giro 1,4 rad/s, velocidad objetivo tangencial 8 m/s, elevación 2,2 m/s y cooldown por actor 0,9 s. Impulsos acotados a 700 N·s horizontal y 200 N·s vertical. Se puede saltar; respawning y agarre no reciben el impulso adicional. Humanos y bots comparten lógica.

Navegación evita entrar en el área barrida y permite salir de ella; respawn la descarta como peligro. El resto del greybox conserva geometría. Ajuste inicial pendiente de sensación humana.

## Primera integración de mando

Stick izquierdo movimiento analógico; derecho cámara; A/✕ salto/subida, B/○ peo, X/□ agarrar o recoger, LB/RB habilidades y RT/R2 usar/cargar/soltar. LT/L2 + stick derecho vertical zoom 5–8 m. Start abre menú; View mantiene marcador; cruceta izquierda alterna auxiliares. Zona muerta 0,18 y rearme en neutral tras interrupciones. No cambia balance, cooldowns ni fuerzas. Detalles y límites en GAMEPAD_VALIDATION.md.

## Respuesta de cámara en partida

El mouse en captura y en modo alternativo gira 0,008 rad/píxel en horizontal y 0,006 en vertical. El stick derecho gira hasta 3,8 rad/s en horizontal y 2,7 en vertical. C recentra con un máximo de 4,2 rad/s.

## Mando, audio y vista libre

Stick izquierdo y cruceta para elegir por posición, A para confirmar y B para volver. Izquierda y derecha ajustan los niveles. La música de menú y partida tiene volumen propio. Zoom de 3,5 a 11 m e inclinación de -0,12 a 1,35 rad.

## Mando y hélice de El Botín

El foco azul indica el control del mando. Los sticks y la cruceta navegan en cuatro direcciones con retorno en los bordes. A avanza o activa el control, y X vuelve atrás. El Botín usa las aspas cinemáticas de la hélice.

## Rendimiento con 12 bots

A partir de nueve participantes, la resolucion interna se limita al 85 % de la resolucion CSS y se reducen el mapa de sombras y las piezas que proyectan sombra en los rivales.

## Rendimiento de los efectos

Desde nueve participantes, se reduce la densidad de partículas de orina, vómito y gas. Los efectos conservan la dirección de las habilidades.

## Impactos visuales de los chorros

Cada emisor de liquido muestrea una trayectoria central como maximo diez veces por segundo. Las gotas usan ese impacto visual para cortar el chorro y generar salpicaduras acotadas.

## Controles táctiles

Palanca flotante a la izquierda (zona muerta 0,14 y velocidad analógica). A la derecha, peo como botón principal, con mear, vomitar y cagar en arco encima, y saltar al lado. En El Botín, la caca se recoge sola al tenerla al alcance (1,35 m); con mouse, teclado y mando sigue siendo una tecla. Arrastrar gira la cámara con la sensibilidad del mouse, también desde un botón apretado. La palanca solo mueve al personaje: la cámara no gira sola. Mear dura mientras se mantiene; vomitar carga al mantener y sale al soltar; cagar arma y usa. No cambia balance, cooldowns ni fuerzas. Sensibilidad, tamaños y FPS pendientes de revisión humana en un celular real.

## Alcance del agarre

Valores en LEDGE_REACH (shared/arena), medidos desde el centro del torso. Sobre una caída de 1,6 m o más, o empujando hacia el borde, se alcanza hasta 1,2 m a los lados y 1,4 m por debajo del borde. En un hueco interior, cada lado cubre como máximo el 30 % del ancho (0,9 m en uno de 3 m), así que caer por el centro sigue siendo mortal. En los demás casos siguen los límites anteriores: 0,48 m y 1 m. Un cuerpo hasta 0,5 m más allá de una esquina también se agarra.

En El Botín también sirven los costados de las rampas, las barandas y los muros. Con suelo cerca, un muro de más de 1,1 m solo se agarra en el aire y empujando hacia él; quien lleva la caca no se cuelga así, porque colgarse la suelta. Quien lleva la caca tampoco se agarra nunca al borde de una rampa, ni al caer (pedido de Adrian, 2027-01-01). No se agarra un muro si al otro lado está el vacío. Si hay una baranda sobre el borde, la subida gana la altura necesaria para pasarla.

## Puntos y trampas de caca

Pisar una trampa ya no derriba: deja los pies pegados 2 s (trapHoldSeconds, 0,5–4 s, F2). La víctima queda de pie, sin moverse, saltar ni usar habilidades. Se frena con una fuerza acotada (60 m/s²), así que un golpe rival todavía la desplaza, y puede recibir vómito o un mojón. Al soltarse tiene la protección breve existente (0,9 s). Quien está colgado de un borde sigue soltándose al tocar una trampa. En El Botín, quien queda atrapado conserva la caca que carga.

Si alguien pisa una trampa y luego cae al vacío, el punto es de quien la puso, aunque otro lo golpee después. Vale hasta 6 s desde que se suelta. La trampa propia no da puntos.

Un mojón acertado en la cabeza de un rival da 1 punto al instante, en todos los modos. Si además cae, el KO suma otro punto. El marcador cuenta juntos KOs y cabezas.

## Agarrar y lanzar

Alcance 1,6 m entre centros, delante del personaje (semiángulo 1,2 rad), sin paredes de por medio. Sujeta 2 s con movilidad 0,65 y sin otras habilidades; quien agarra mira hacia la mira o la cámara. Termina con una patada por la espalda de 560 N·s horizontales y 260 verticales, que derriba. Recarga 4 s. El intento no depende de que haya alguien: tras 0,15 s sin atrapar a nadie, quien falla completa 0,8 s sin moverse ni actuar y gasta la recarga. El agarrado se suelta con 8 toques rápidos del mismo botón; la barra pierde 0,2 por segundo, así que en 2 s hacen falta unos 6 toques por segundo. Al soltarse queda protegido 0,9 s. No toma a derribados, colgados, ya agarrados ni protegidos. Se suelta sin lanzar si quien agarra queda derribado, aturdido, colgado o agarrado, o si algo los separa más de 2,2 m. La sujeción es una fuerza acotada: no escribe velocidad ni posición. La recogida de la caca tiene prioridad en la misma tecla. Los bots lo usan y tratan de soltarse con 4,3 a 6,7 toques por segundo. Ajustable en F2; fuerza y recarga pendientes de revisión humana.

## Salto un 20 % más alto (2026-12-31)

A petición de Adrian, `jumpHeight` pasa de 1,1 a 1,32 m con la misma escala de gravedad 1,4. Altura medida en test ≈1,28 m. Los tests de salto ajustan sus límites a la nueva altura; el de pulsación caducada pulsa más alto porque la caída ahora es más rápida al pasar por 1,6 m. Pendiente playtest humano, sobre todo en El Botín, donde el salto más alto facilita llegar a estaciones y muros.

## El vaivén: baños que se turnan (2027-01-02)

Solo en este mapa, un único baño recibe la caca a la vez, el mismo para todos. Cambia al otro con cada entrega, y también a los 25 s sin entregas (`alternate` en el mapa), con 5 s de aviso. Cada ronda empieza en el baño contrario a la anterior. El baño cerrado no cuenta; si se abre con alguien encima que lleva la caca, entrega. Los bots van siempre al abierto.

- Trampolín: 10,5 m/s hacia arriba y hasta 7,5 m/s en la dirección en que se corre, con control en el aire. Parado, rebota en el lugar.
- Ascensor: 2,8 m de recorrido y una vuelta cada 5,7 s, con pausa arriba y abajo.
- Lanzador: una bola por vuelta de la barra (5,7 s), a 8 m/s; empuja sin derribar, así que quien lleva la caca la conserva. Avisa 1 s antes.
- Barra: la misma fuerza que la hélice; derriba y suelta la caca.

Todo lo que se mueve depende del ángulo de la barra, que ya viajaba por la red. Ajustes pendientes de prueba humana.

## Habilidades al apretar (2027-01-02)

A petición de Adrian, toda habilidad sale al apretar su botón, sin seleccionar, mantener ni soltar. Reemplaza la selección con clic y la carga del vómito. PC: Q mear, E vomitar, R cagar, Shift peo; el clic izquierdo repite la última. Mando: RT/R2 mear, RB/R1 vomitar, LB/L1 cagar, B/○ peo; la cruceta también las lanza.

Mear: una pulsación da el chorro completo (2 s) y otra lo corta; las repetidas en los primeros 0,3 s no cuentan. Vomitar sale siempre con la fuerza que antes tenía un toque: alcance 3 m e impulso 200 N·s. Cagar en suelo pone la trampa; en el aire deja armado el mojón para caer sobre una cabeza, y sigue armado hasta usar mear o vomitar. El cliente ya no envía `vomitHeld`; la simulación todavía lo acepta de versiones anteriores, por lo que el protocolo P2P no cambia.

Con un enemigo agarrado, el mismo botón de agarrar lo patea al instante. Sin pulsarlo, la patada sale sola a los 2 s, como antes.
