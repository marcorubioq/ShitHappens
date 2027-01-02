# Changelog

## El vaivén, mapa con entregas alternadas

- Cuarto mapa de El Botín, a partir del dibujo de Adrian: centro giratorio con la caca, trampolines, ascensores, lanzadores y un baño en cada extremo.
- Solo un baño está abierto a la vez. Cambia con cada entrega o a los 25 s, con aviso de 5 s: cartel, cuenta regresiva, sonido y parpadeo del baño que viene.
- Ayudas: rayo de luz y letra de color en el baño abierto, tapa que se abre y se cierra, flechas en las rampas, flecha sobre quien lleva la caca y marca sobre la caca.
- Sonidos propios generados por código (cambio a A, cambio a B, aviso, lanzador y ascensor).
- Modelo hecho en Blender con un script reproducible (`scripts/assets/vaiven-model.py`), sin texturas.
- La barra y la hélice giran suaves también para los invitados, en todos los mapas.
- `scripts/diagnostics/loot-balance.mts` juega rondas con bots y cuenta entregas y caídas por mapa.
- Sube la versión del protocolo entre pares a 17: no juega con versiones anteriores.

## Menú más corto y con botones fijos

- De la portada a la partida hay tres pantallas en vez de seis: portada, Partida (modo, mapa y duración) y Jugadores (bots, personaje y sala). La pantalla de revisión desaparece; su resumen se ve arriba en Jugadores.
- ATRÁS, CONTINUAR y ¡A JUGAR! quedan siempre a la vista abajo. Si algo no cabe, solo se desplaza el centro.
- El control de bots va arriba de la lista, y los 13 puestos se dibujan desde el principio: agregar bots ya no mueve ningún botón.
- Mando: A elige un modo o mapa y, si ya está elegido, continúa. En la última pantalla lleva a ¡A JUGAR! en vez de iniciar por accidente.
- No cambia el protocolo entre pares.

## Jugar cuando el wifi no deja conectar directo

- Si dos aparatos no logran hablarse directo en 7 s, la partida entre ellos pasa por el servidor de salas. Antes el invitado veía «Estableciendo conexiones» y a los 20 s volvía al menú.
- Solo el invitado afectado usa esa ruta; los demás siguen directos. En F2 aparece como «servidor de salas».
- El motivo por el que se cierra una sala se ve siempre arriba en la pantalla, y dice claramente cuando las versiones del juego son distintas.
- El protocolo entre pares sigue en 16. Para usar la ruta nueva, los dos aparatos y el servidor de salas necesitan esta versión.

## Partidas llenas sin lag y versión de escritorio

- Los estados de la partida viajan en binario: con 13 participantes pasan de unos 15 KB a unos 2 KB. El anfitrión sube unas 7 veces menos y un paquete perdido casi nunca cuesta un estado entero.
- Los invitados continúan el movimiento desde lo que ven en pantalla, sin saltos cuando los estados llegan irregulares.
- Si se cae el servidor de salas durante una partida, los jugadores ya conectados siguen jugando. Antes se cortaba.
- Crear o unirse a una sala espera hasta 75 s a que despierte el servidor público, con aviso; el juego lo despierta al abrirse.
- Los bots buscan su camino más barato en El Botín, sobre todo cuando su destino está en el aire, con las mismas decisiones.
- Versión de escritorio: usa por defecto las mismas salas que el link público, instrucciones nuevas y comprobación del paquete con el menú V3.
- `scripts/diagnostics/peer-room.mts` llena una sala con clientes reales de teclado, táctiles y de mando, y mide FPS, estados y subida.
- Nueva dependencia: fflate 0.8.4 (MIT, sin dependencias), para comprimir de forma síncrona.
- Sube la versión del protocolo entre pares a 16: no juega con versiones anteriores.

## Anto

- Noveno personaje, Anto en caricatura, a partir del video que pasó Adrian: pelo oscuro ondulado hasta los hombros con chasquilla, ojos kawaii negros con brillos blancos, cachetes rosados y sonrisa, polerón negro holgado con capucha y corazones rosados y estrellas lilas, pantalón oscuro y zapatillas lilas.
- Mismo estilo que los demás: formas lisas, con bordes lilas en el polerón para que su contorno se vea sobre el negro.
- Las puntas de los cordones del polerón son rosadas para el primer jugador y toman el color de cada jugador en los demás.
- Sube la versión del protocolo entre pares a 15.

## Mia

- Octavo personaje, Mia en caricatura, a partir de la foto que pasó Adrian: pelo largo, oscuro y ondulado con chasquilla, ojos kawaii negros con brillos blancos, cachetes rosados y sonrisa, polera blanca con cerezas rosadas y bordes ondulados, jeans anchos azules y zapatillas rosadas.
- Mismo estilo que los demás: formas lisas y líneas negras en los bordes ondulados y en la basta de los jeans.
- Un lacito en el pelo es rosado para el primer jugador y toma el color de cada jugador en los demás.
- Sube la versión del protocolo entre pares a 14.

## Sofía ciclista

- Séptimo personaje, Sofía, un personaje cartoon a partir de la foto que pasó Adrian: casco de bici rosado con borde verde limón y ventilas, pelo largo y ondulado, ojos kawaii negros con brillos blancos, cachetes rosados y sonrisa, polera blanca con un estampado, short negro, rodilleras rosadas con tela morada de puntitos y zapatillas rosadas. Sin skate.
- Mismo estilo que los demás: formas lisas y líneas negras en el casco, el estampado y las zapatillas.
- El casco es rosado para el primer jugador y toma el color de cada jugador en los demás.
- Sube la versión del protocolo entre pares a 13.

## Gato caja

- Sexto personaje, a partir del dibujo que pasó Adrian: un gato café con la cabeza cuadrada, dos orejas puntiagudas arriba y dos orejas caídas a los lados, ojos grandes con pupila negra y brillos blancos, nariz y boquita pequeñas, cuerpo ovalado, manchas blancas en el pecho y la espalda, brazos abiertos, piernas largas y cola esponjosa con punta blanca.
- Mismo estilo que los demás: líneas negras en todas las aristas de la cabeza, en las orejas y alrededor de los ojos y las manchas.
- Lleva un collar del color de cada jugador, rojo para el primero.
- Sube la versión del protocolo entre pares a 12.

## Terry

- Quinto personaje, a partir del dibujo que pasó Adrian: Terry, un perrito ángel dorado con orejas caídas rosadas por dentro, ojos kawaii negros con brillos blancos, cejitas, hocico crema con nariz café y boca ω, guata crema, manchas rayadas en el costado y la espalda, bracitos estirados con almohadillas rosadas, alitas blancas con plumas, colita peluda y aureola.
- Mismo estilo que los demás: formas lisas y bordes negros en el hocico, la guata, las manchas, las orejas, las alas y la aureola.
- La aureola es dorada para el primer jugador y toma el color de cada jugador en los demás.
- Sube la versión del protocolo entre pares a 11.

## Gato unicornio

- Cuarto personaje, a partir del dibujo que pasó Adrian: en el mismo estilo que el primer gato: formas lisas y bordes limpios, ojos kawaii negros con brillos blancos, boca ω con trazo grueso, cuerno y orejas arcoíris con líneas negras (rojas por detrás), cuerpo fucsia con un corazón con borde negro, mancha blanca a rayas en el costado, bracitos redondos rosa claro, piernas ciruela y colita de chancho en tirabuzón.
- El corazón es rosa para el primer jugador, como en el dibujo; los demás lo llevan de su color. Los bots alternan entre los cuatro personajes.
- Ojos rehechos como discos apilados que no se hunden en la cabeza, también en el modelo ligero, y brazos y manos más gruesos para que se vean (pedido de Adrian).
- Solo cambia lo visual. Protocolo P2P versión 10.

## El Botín: La torre central (cajas grises)

- Segundo mapa de El Botín, elegido por Adrian: bases altas al oeste y al este, pasarelas hacia una torre central con la hélice arriba, y rampas del suelo a cada base. Se elige en el paso Mapa del menú; La Fábrica sigue siendo el mapa por defecto.
- Por ahora rampas y agarre de bordes sustituyen a montacargas, cintas y ventiladores, que llegarán después. La cima de la torre se alcanza saltando desde una pasarela y agarrando el borde; los bots no suben a ella.
- Tercer mapa, El zigzag, el más difícil: bases en esquinas opuestas, rampas estrechas de un personaje de ancho que bajan en zigzag hasta un suelo central pequeño con la hélice a ras de suelo, y una fila de piedras para subir saltando. No hay piso inferior: caer es caer.
- Quien lleva la caca ya no se agarra a los bordes de las rampas, en ningún mapa.
- La física, los bots, la mercancía y la vista leen el mapa elegido; La Fábrica no cambia. Protocolo P2P versión 9.

## Perro mochilero y salto más alto

- Tercer personaje, a partir del dibujo que pasó Adrian: perro de cabeza cuadrada con ojos grandes, orejas largas (la izquierda doblada), sombrerito blanco, collar negro, manchas marrones en la cabeza, la panza y el costado, cola y mochila con un hueso.
- La mochila es verde para el primer jugador, como en el dibujo; los demás la llevan de su color. Los bots alternan entre los tres personajes.
- Solo cambia lo visual: choques, velocidad y alcance son los mismos. Protocolo P2P versión 8: todos los jugadores deben usar la misma versión del juego.
- El salto sube un 20 %: `jumpHeight` pasa de 1,1 a 1,32 m (medido ≈1,28 m). Afecta a todos los modos, humanos y bots.
- El perro está hecho con formas lisas (caja de bordes redondeados, orejas, brazos y piernas de tubo) en vez de superficies de rejilla, así que ya no se ven polígonos duros. Las manchas tienen borde negro, y la mochila es maciza con el hueso grande en la espalda: antes se veía hueca por detrás.

## Agarre justo: fallar, soltarse y patada

- El botón de agarrar funciona siempre, haya o no alguien cerca, y ya no se ilumina cuando hay un enemigo al alcance. Fallar deja al jugador quieto y sin poder actuar 0,8 s, y gasta la recarga de 4 s.
- El agarrado se suelta apretando rápido el mismo botón (F, X/□ o ✊). Ocho toques llenan la barra, que baja si se afloja. Al soltarse, los dos salen separados.
- Si no se suelta, el agarre termina con una patada en el trasero: el agarrado queda de espaldas y quien lo sujeta echa la pierna atrás antes de patear.
- Los bots ahora agarran, fallan y tratan de soltarse, con las mismas reglas.
- Protocolo P2P versión 7: todos los jugadores deben usar la misma versión del juego.

## Muñeco de nieve

- Segundo personaje, a partir del dibujo que pasó Adrian: sombrero negro, ojos grandes, nariz de zanahoria, bufanda, brazos de rama y piernas cortas con rodillas. El gato morado sigue igual.
- En la pantalla de jugadores cada uno elige su personaje, también los invitados, y el juego lo recuerda. Los bots alternan entre los dos.
- La bufanda es roja para el primer jugador, como en el dibujo; los demás la llevan de su color.
- Solo cambia lo visual: choques, velocidad y alcance son los mismos. Protocolo P2P versión 6: todos los jugadores deben usar la misma versión del juego.

## Personaje principal

- El personaje provisorio pasa a ser el del dibujo que pasó Adrian: gato morado de peluche con ojos de botón arcoíris, chasquilla arcoíris, panza lila con arcoíris y nubes, brazos lila, piernas moradas oscuras con garras y cola enroscada.
- Lo usan jugadores, bots, podio y Fart Lab. El primer jugador es morado; los demás llevan coral, celeste o lima para distinguirse. El lima reemplaza al lila de antes, que se confundía con el morado.
- Conserva todas las animaciones. Las piernas tienen rodillas y los pies pisan el suelo y apuntan hacia donde corre, sin torcerse, la boca se abre al vomitar o caer y la cola se mueve. El vómito sale de la boca nueva.
- Solo cambia lo visual: choques, velocidad, alcance y red siguen igual.

## Peo con más empuje

- El peo empuja a los enemigos cercanos con 500 N·s en lugar de 240: en suelo plano salen a unos 3,6 m en lugar de 1,3 m. El radio (2 m), la recarga y el impulso propio no cambian. El control de F2 llega ahora a 900.

## Correr como Naruto

- Al correr hacia delante a buena velocidad, el personaje inclina el torso y lleva los dos brazos estirados hacia atrás. Vale para jugadores y bots. Andando despacio, de lado, hacia atrás, atacando o cargando una caca se ve como antes. Es solo visual: la velocidad, los choques y la red no cambian.

## Gritos al caer

- Tres gritos nuevos, hechos en ElevenLabs, se alternan al caer al vacío y se van apagando durante la caída.
- El grito y el sonido de caída parten apenas la caída no tiene vuelta (sin piso ni borde al alcance), no al llegar al fondo. Si el jugador se salva, se cortan. Sin cambios de simulación ni de red.

## Colgarse más fácil

- Al caer cerca de un borde, el personaje se agarra desde más lejos, también en las esquinas. En El Botín también se cuelga de rampas, barandas y muros.
- Estando colgado se puede subir a los 0,5 s, antes 3 s. Si se pulsa saltar antes, sube al cumplirse ese tiempo.

## Puntos y trampas de caca

- Un mojón en la cabeza de un rival da 1 punto al instante. Si además cae, el KO suma otro.
- La trampa de caca atrapa 2 segundos de pie en vez de derribar. A quien está colgado de un borde lo sigue soltando.
- Si alguien pisa una trampa y después cae, el punto es de quien la puso, aunque otro lo empuje.
- El marcador dice "Puntos" donde antes decía "KOs". Protocolo P2P versión 5: todos los jugadores deben usar la misma versión del juego.

## Agarrar y lanzar enemigos

- Agarrar (F, X/□ o el botón ✊ del celular) toma al enemigo que tienes delante durante 2 s y luego lo lanza hacia donde miras. Al que agarran no puede moverse ni atacar. Si derriban o aturden a quien agarra, lo suelta sin lanzarlo.
- Caer al vacío después de un agarre o un lanzamiento cuenta como KO de quien agarró. Un portador agarrado suelta la caca al ser lanzado.
- En El Botín, F y X/□ siguen recogiendo la caca cuando está al alcance. Con la caca encima no se puede agarrar. Los bots todavía no agarran.
- Protocolo P2P versión 5: todos los jugadores deben usar la misma versión del juego.

## Controles táctiles

- En un celular aparecen una palanca, los botones de las habilidades y el de saltar. En El Botín la caca se recoge sola al pasar sobre ella. Arrastrar el lado derecho, o un botón apretado, gira la cámara. Cada botón muestra su recarga, y la carga del vómito o la orina que queda.
- Con los controles táctiles, la palanca solo mueve al personaje. La cámara gira únicamente al arrastrar el dedo; ya no gira sola con él.
- Los menús y la partida se acomodan a una pantalla horizontal baja. La partida pide pantalla completa al empezar.
- Manda el último dispositivo usado: el mouse o un teclado físico devuelven la interfaz de PC. Sin cambios de simulación ni de red.
- `scripts/offline/build.mjs` empaqueta el juego en un solo HTML que funciona sin red, para probar contra bots en un celular.

## Juego publicado en Render

- El servidor de salas también sirve el juego compilado, así que un solo link abre el juego y conecta las salas.

## P2P — menos retraso con mala conexión

- Si la conexión no da abasto, el anfitrión se salta estados en lugar de acumular hasta 512 KB de estados viejos. Los controles del invitado responden antes; la cantidad de estados por segundo no mejora.

## P2P — pulsaciones del invitado

- Un salto, un ataque o una recogida del invitado ya no se pierde si el anfitrión se congela más de 250 ms: se aplica al reanudar, hasta 1 s después. El movimiento y los controles mantenidos siguen cortándose a los 250 ms.

## P2P — recorte de snapshots

- La configuración, los nombres, los colores y los slots viajan solo al empezar o cuando cambian, por el canal fiable. Los demás estados se redondean a 3 decimales y omiten datos de depuración: el invitado ve "—" en esos campos del panel auxiliar.
- La cuenta atrás envía 20 estados por segundo en lugar de 60.
- Protocolo P2P versión 3: todos los jugadores deben usar la misma versión del juego.

## Diagnóstico de rendimiento del invitado

- F2 muestra FPS, tiempo medio y pico por fotograma, cadencia de estados del anfitrión y mayor intervalo entre estados.

## P2P entre redes y diagnóstico F2

- F2 muestra señalización, ICE, ruta WebRTC, latencia de ida y vuelta y errores en sala y partida.
- Blueprint gratuito de Render con `/health` y soporte para su variable `PORT`. Google STUN ya era el valor predeterminado y se mantiene.

## El Botín — entrega de cacas normales

- Ambos inodoros reciben la caca automáticamente. La entrega libera al portador, suma 5 puntos y repone la mercancía. El marcador conserva 1 punto por KO válido.

## Unreleased — planificación

- Paquete inicial de diseño, arquitectura y prompts H0–H7.
- No se ha implementado ni probado código del videojuego.

## H0 — aceptado tras revisión visual (2026-12-28)

- Monorepo npm workspaces, cliente Three.js/WebGL2 con React UI, shared y simulation con Rapier WASM; workspace de servidor reservado.
- Cubo dinámico sobre plataforma, caída repetible, pausa, snapshots y liberación de recursos.
- Acumulador fijo, validación de configuración, CCD y predicción de contacto ajustada tras prueba física.
- ESLint, Prettier, TypeScript strict, cinco tests Vitest y un smoke Playwright; CI configurada.
- Documentación de comandos, versiones, resultados y limitaciones. Sin commit ni publicación y sin avanzar a H1.

- El usuario acepta H0 tras revisar la escena. H1 continúa pendiente de autorización.

## H1 — implementado, pendiente de playtest (2026-12-28)

- Personaje dinámico con movimiento relativo a cámara, salto por pulsación, inercia, equilibrio, impacto, derribo, recuperación y caída al vacío.
- Ragdoll incremental de cuatro articulaciones: pasivo, híbrido por defecto y activo experimental; comparativa medida.
- Cámara orbital, malla provisional original con elasticidad visual, panel F2 local con colliders, parámetros, métricas y presets versionados.
- 14 tests unitarios y dos pruebas Chromium; regresiones de H0 conservadas. Mediciones y límites en docs/H1_VALIDATION.md.
- Pendiente aceptación humana. Sin bots, habilidades, publicación ni avance a H2.

## Ajuste H1 — giros y salto (2026-12-28)

- Giro físico coordinado de cara, torso y extremidades; torque amortiguado y ángulo corto, sin doble yaw visual.
- Salto objetivo 1,1 m y gravedad efectiva ×1,4 durante salto voluntario: vuelo medido de 1,067 a 0,783 s y elevación de 1,435 a 1,060 m.
- Parámetros nuevos en F2 y compatibilidad con presets v1 anteriores. Regresiones ampliadas a 16 tests, conservando impactos y estados.
- Revisión solicitada tras primer playtest; pendiente nuevo visto bueno de H1.

## H1 — suavizado al avanzar (2026-12-28)

- Interpolación de posición/rotación entre ticks físicos y cámara siguiendo la misma pose de presentación.
- Historial reiniciado al pausar, resetear, cambiar configuración o visibilidad; sin modificar física ni impactos.
- 18 tests, con regresión numérica a 144 Hz y comprobación de quaternions; pendiente nueva revisión visual del usuario.

## H1 — aceptado tras ajustes (2026-12-28)

- El usuario confirma que movimiento, giro y salto se sienten mejor y autoriza H2. H1 queda aceptado; comienza trabajo local de bots en feat/h2-local-bots.

## H2 — implementado, pendiente de playtest (2026-12-28)

- Menú Entrenamiento con 0–3 bots y opciones de comportamiento; sin servicios externos.
- Mundo físico compartido y mismo controlador para humanos/bots; IA de persecución, rodeo, evasión de bordes y recuperación.
- Kill plane y respawn automático seguro, sin crear cuerpos adicionales; interpolación por generación.
- Render de cuatro personajes por color y panel F2 de estados/targets y parámetros IA.
- 28 tests y cuatro pruebas Chromium; protocolo de 180 s simulados documentado en docs/H2_VALIDATION.md. Playtest humano pendiente, H3 no iniciado.

## H3 — combate implementado, pendiente de playtest (2026-12-28)

- Chorro continuo, vómito en cono con stun/interrupción e inmunidad, trampa de un uso y peo con dash físico/knockback radial y límite aéreo.
- Cooldowns, preparación y configuración compartidos con bots; señales procedurales y HUD. Panel F2 de parámetros de combate.
- Apuntado con ratón; cámara pasa a botón central o Alt + izquierdo para separar disparo y giro.
- 36 tests y cinco pruebas Chromium; 180 s simulados con uso de las cuatro habilidades por cada bot. Dash medido y ajustado a ≈4,04 m en suelo libre.
- Informe en docs/H3_VALIDATION.md. Sin publicación ni avance a H4.

## H3 — orine visual con caída (2026-12-28)

- Chorro balístico con superficie continua cercana, fragmentación en gotas, inercia al girar y salpicaduras.
- Pool limitado e instancias GPU, transparencia/brillo, pausa y limpieza de recursos. Sin cuerpos de partículas ni cambios en combate.
- 41 tests y seis pruebas Chromium; capturas de arco/giro/drenaje revisadas. Pendiente visto bueno del usuario.

## H3 — vómito viscoso (2026-12-28)

- Ráfaga desde la boca con grumos verdes/ocres, hilos viscosos, gravedad y salpicaduras.
- Manchas temporales; pools de partículas e instancias limitados, pausa y limpieza al reiniciar.
- Orine aprobado conservado y reglas de combate sin cambios. Sin avance a H4.
- Lint, tipos, build, 44 tests y siete pruebas Chromium correctos. Capturas revisadas; pendiente aprobación visual del usuario.

### Revisión tubular y restos de comida

- Sección circular del chorro y conexiones más gruesas para dar volumen tubular.
- Trozos de comida poliédricos que giran, rebotan y reposan antes de desaparecer a los 4,5 s; pool limitado a 192.
- Sin cambios en el orine ni reglas de combate. Capturas de ráfaga, restos y drenaje revisadas.

## H3 — Fart VFX Lab independiente (2026-12-28)

- Nueva entrada ?lab=fart con cuatro emisores, ButtSocket, explosión/chorro/estela de gas procedural, ondas 3D, líneas y distorsión opcional.
- Squash & stretch con recuperación amortiguada, inclinación y movimiento secundario visual; collider separado.
- Física con impulso, knockback radial, falloff, oclusión, CCD y carga aérea configurable; dummies, props y plataformas de prueba.
- Panel en vivo, dos cámaras, métricas, repetición, restauración e importación/exportación JSON validada.
- Entrenamiento y vómito conservados. Sin networking, nuevas dependencias ni avance a H4. Informe en docs/FART_VFX_LAB.md.
- Lint, tipos, 55 tests, build y nueve pruebas Chromium correctos; capturas revisadas. Pendiente aprobación visual humana.

## H4 — Arena vertical y agarre de bordes (2026-12-28)

- Arena de tres alturas con rampas/descansos, barra giratoria, trampolín e hielo; datos compartidos entre collider/render y rutas de bots multinivel.
- KO único por caída al vacío, crédito al último atacante válido y respawn seguro; caer a un piso inferior no elimina.
- Agarre físico vulnerable a meao, vómito y trampa de caca. Subida con Espacio tras tres segundos; sin cuenta atrás.
- Cámara más abierta con detección de terreno y VFX adaptados a superficies elevadas. Entrenamiento plano y Fart VFX Lab conservados.
- Diez pruebas Chromium y protocolo de 180 s simulados correctos. Pendiente playtest humano; sin H5 ni publicación.
- Lint, tipos, build y 69 tests correctos; informe en docs/H4_VALIDATION.md.

### Cámara detrás y mayor velocidad

- Seguimiento suave de la intención de movimiento, independiente del bamboleo físico y del apuntado en reposo; C/botón para recentrar.
- Marco de movimiento estable al mantener teclas, altura suavizada en salto y terreno interpuesto temporalmente transparente.
- Velocidad 6,5 m/s y aceleración máxima 30 m/s² para humano/bots, con respuesta más rápida y knockback conservado.
- Fart VFX Lab conserva Orbital y actualiza Gameplay. H4 pendiente de revisión humana.
- Lint, tipos, 73 tests, build y once pruebas Chromium correctos; capturas revisadas.

### Órbita manual y nuevos controles

- Cámara con botón derecho, sin autorrotación al retroceder o moverse lateralmente; C recentra por petición.
- Q mantenida para mear, E para vomitar, R para trampa y Shift para peo. WASD conservado; reinicio por interfaz.
- Botón izquierdo del escenario sin habilidades. HUD, ayuda y laboratorio actualizados; velocidad y física conservadas.

Corrección del usuario antes del cierre: Q/E/R seleccionan y clic izquierdo usa la habilidad equipada; mantener para mear, un clic para vómito/trampa. Shift sigue directo. HUD destaca selección y sus botones seleccionan sin lanzar. El derecho permanece para cámara y cancela fuego mantenido.

### Arena más grande, sin rampas y con agujeros

- Base ampliada a 32 × 32 m con cuatro agujeros reales y caminos alrededor; rampas y descansos retirados.
- Colliders, render, partículas y consultas de suelo coherentes; agarre en bordes interiores.
- Bots con rutas alrededor de huecos y acceso por salto/agarre; respawns con margen de suelo. Hielo y trampolín reubicados.
- Cámara y controles conservados; 75 tests y build correctos. Pendiente revisión humana.
- Doce pruebas Chromium completas correctas, incluida caída por hueco y respawn seguro.

### Ocultar UI excepto habilidades

- H / Ocultar UI oculta paneles, cabecera y resto de overlays, conservando las habilidades utilizables.
- H / Mostrar UI restaura; Escape mantiene el menú accesible. Formularios ignoran el atajo.
- Sin cambios de cámara, controles de combate ni simulación.
- Lint, tipos, 75 tests, build y trece casos Chromium correctos; captura de modo solo habilidades revisada.

## H4: sensación de peso

- Caída más rápida, menor control aéreo y aceleración algo más gradual con velocidad de carrera conservada.
- Equilibrio compensado por gravedad; subida y trampolín ajustados para conservar acceso por impulsos. Bots saltan más cerca del destino.
- Lint, tipos, 76 tests, build y 13 casos Chromium correctos.

## H4: respuesta del movimiento y salto permisivo

- Respuesta más pronta al acelerar y freno más firme al invertir, conservando inercia al soltar.
- Salto con 100 ms de margen tras borde y 120 ms de memoria antes de aterrizar, sin doble salto.
- Parámetros configurables en F2 y compatibilidad con presets anteriores; regresiones de borde, memoria, impactos, reset e inversión.

## H4: alcance del meao

- Alcance de 4 a 6 m, con chorro visual más largo y caída conservada.
- Regresiones de empuje dentro/fuera del rango y longitud del líquido.

## H4: mojón aéreo y segundo salto

- R + clic en el aire golpea una cabeza cercana desde arriba: derribo, interrupción y salto de rebote físico al acertar.
- Suelta a los colgados con impulso descendente/hacia fuera y atribuye el golpe al atacante.
- Comparte cooldown de caca, una tentativa por vuelo y no permite obtener rebote al fallar ni sobre víctimas caídas/inmunes. La trampa en suelo se conserva.
- Mojón cosmético adherido temporalmente a la cabeza; parámetros de combate y ayuda contextual en HUD.

### Balance del mojón aéreo

- Solo se activa durante descenso; subir o estar en el ápice no consume habilidad ni deja el golpe pendiente.
- HUD indica cuándo se puede usar y los bots respetan la misma regla.

### R armada y segundo salto dirigible

- R seleccionada activa el mojón al caer sobre una cabeza, sin clic; cambiar de habilidad lo desarma.
- No consume habilidad al caer sin objetivo; contacto vertical más cercano.
- WASD permite redirigir el rebote con fuerzas; saltos normales conservan control y peso.

### Restauración de efectos del peo

- Arena y entrenamiento reutilizan el gas, onda 3D, estela, líneas y deformación de Fart VFX Lab al ejecutar peo.
- Deduplicación de eventos y limpieza en pausa/reset/respawn, sin modificar dash ni caca.

### Análisis de partida H4

- Sesión de tres minutos en navegador contra tres bots, con vídeo y telemetría local.
- Informe H4_PLAYTEST_3MIN.md distingue problemas observados, revisión de código y límites del control automatizado. Sin cambios de balance.

### Correcciones tras el match y giro al retroceder

- El movimiento vuelve a orientar al personaje; cursor persistente ya no fuerza caminar de espaldas fuera de un ataque.
- HUD de skills comunica derribo, recuperación, respawn y Espacio para subir incluso con UI oculta.
- Respawn conserva órbita y usa transición de seguimiento; no lleva cámara al centro ni bajo el suelo.
- Recuperación más corta/asistida junto a paredes y corredores laterales ampliados a 2 m.
- Bots conservan combate durante navegación y usan rangos reales; mayor cuidado en trayectos de dash.
- Señal de cabeza para R y prioridad de Shift, conservando control del rebote con peo propio.
- Pruebas y partida deliberadamente no ejecutadas por instrucción del usuario; validación pendiente.

### Centro abierto y partida grabada

- Eliminados ambos bloques centrales, colliders, agarres fantasma y rutas superiores; barra y spawns ajustados al suelo.
- Arena abierta conserva huecos, hielo, trampolín, bordes y efectos.
- Segunda sesión grabada de tres minutos contra tres bots e informe comparativo, sin errores de ejecución.
- Regresiones adaptadas a geometría real y corregida precisión del campo de recuperación debug para aceptar 0,65 s.

### Paquete portable Windows

- ZIP de playtest con Jugar.exe, juego compilado, controles y licencias. Sin Node.js ni instalacion de dependencias.
- Build/tipos, lint y verificacion del ZIP extraido correctos; sin solicitudes externas en el juego comprobado.

### Animación procedural y dash por intención

- Checkpoint local previo 57fc775, etiqueta checkpoint/h4-before-animation.
- Dash en dirección de movimiento sin esperar giro del torso, con seguridad bot y chorro visual alineados.
- Protección breve al levantarse y rechazo de trampas encadenadas durante derribo/recuperación.
- Bots consideran cooldown al aproximarse para R y pueden cerrar distancia desde órbita.
- Pasos alternados, poses de salto/caída/aterrizaje, recuperación, stun y ataques sobre malla, con ragdoll físico prioritario.
- Gas de arena menos opaco y más breve, con desvanecimiento cerca de cámara; laboratorio conservado.
- Sin regenerar paquetes ni ejecutar otra partida de tres minutos.

### Mayor empuje del meao

- Fuerza continua duplicada de 720 a 1.440 N; alcance 6 m y cooldown conservados.
- Prueba física comparativa de velocidad/desplazamiento con frenado original.

## H4 — gestos secundarios y manos de agarre

- Manos separadas siguiendo el borde, palmas apoyadas y brazos dirigidos desde hombros; esfuerzo corporal sin desplazar apoyos.
- Contrapeso de frenada/giro, equilibrio visual en bordes, golpes direccionales, subida, rebote con patada/torsión, gestos faciales y reacciones de KO/respawn.
- Presentación interrumpible y congelable con pausa, sin cambios de collider, impulso o controles. Sin nuevo ZIP ni match de tres minutos; aceptación H4 pendiente.

## H4 — prueba grabada con doce bots

- Modo explícito de carga local con doce bots y un humano; opción de menú solo en desarrollo con ?stress=12.
- Grupos de colisión para todos los actores, puntos adicionales separados y colores válidos; reglas físicas y de combate conservadas.
- Grabación autorizada reducida a dos minutos por indicación del usuario. Sin nuevo ZIP ni publicación remota; H4 pendiente de aceptación humana.

## H4 — doce bots permanentes y trampas activas

- Doce bots por defecto en el menú y sesión normal, sin query de desarrollo; cantidades menores disponibles para diagnóstico.
- Cuatro placas señalizadas lanzan hacia agujeros. Hélice de 6 m, más rápida y con golpe tangencial de derribo, limitado por actor.
- Puntos de aparición fuera de peligros, consultas compartidas para bots/respawn, pruebas de dirección y cooldown sin teletransporte.
- ZIP Windows actualizado autorizado, conserva las animaciones, líquidos y meao reforzado de revisiones anteriores. Balance pendiente de revisión humana; sin nueva partida grabada.

## Partida local: lobby, rondas y podio

- Lobby con doce bots por defecto, cantidad de rondas y tiempo por ronda; validación compartida. Marcador acumulado con Tab y reloj de simulación.
- Resumen entre rondas, final con podio (baile/salto/idle), empate explícito y revancha que conserva configuración y reinicia progreso.
- H muestra auxiliares, ocultos por defecto. Habilidades/tiempo/ronda permanecen visibles.
- Respawn más rápido con vista de arena y retorno suave; enganche al borde gradual y vulnerable a ataques, sin teletransporte.
- Pruebas de ciclo, puntuación, captura inclinada, cámara y regresiones visuales. Sin networking ni nuevo ZIP; revisión humana pendiente.

## H5 — primera sala P2P

- Crear/unir sala privada de dos humanos con código, señalización WebSocket y WebRTC DataChannels.
- Autoridad de física/combate en el anfitrión, entradas remotas validadas y snapshots interpolados; dos bots opcionales en sala, doce conservados localmente.
- Configuración de lobby, pausa del host, rondas, resultados y revancha compartidos. Invitado usa su personaje/cámara/HUD y vuelve al lobby al perder host.
- Límites de mensajes, heartbeat, corte de controles obsoletos, deduplicación y epoch frente a paquetes atrasados.
- STUN/TURN configurable y documentación de ejecución; primera prueba real en dos contextos de navegador. Sin publicación, cuentas, migración de host, cuarto humano ni nuevo ZIP.

## Cámara libre y zoom corto

- Juego: mouse libre con captura del cursor por clic, sin mantener botón derecho. WASD sigue la vista y el apuntado usa mira central.
- Rueda entre 5–8 m, empieza a 6,5 m y cambia suavemente; sin alterar ángulo ni FOV.
- Escape libera y abre menú; H libera para auxiliares; clic de recaptura no dispara. Pausa/resultados limpian captura y controles.
- Laboratorio independiente conserva su cámara. Habilidades, dash y caca aérea conservados hasta su revisión específica; red en standby.

## Corrección de cámara y disparos bloqueados

- Solicitar captura del mouse al iniciar desde el lobby.
- Si Pointer Lock falla, permitir cámara dentro de la ventana y disparos con selección Q/E/R, con mira central y aviso de modo alternativo.
- Conservar clic de recaptura sin ataque accidental en modo normal. Sin cambios de balance o controles de habilidades.

## Captura de mouse y Alt+Tab

- Liberar mouse y controles al perder foco; recaptura por clic al volver sin disparar ni abrir lobby por el cambio de ventana.
- Suspender avance local mientras la ventana está fuera de foco, sin acumular teclas o tiempo.
- Escape conserva liberación del navegador. Fallback funcional cuando no se permite captura, sin prometer confinamiento nativo.

### Revision de empuje y carga (pendiente de balance humano)

- Meao: 24 a 42 m/s2 equivalentes a 60 kg (+75%); conserva alcance 6 m y cooldown 2 s.
- Vomito: E selecciona, mantener clic carga en 1.2 s, soltar dispara tras 0.25 s. Alcance 3 a 6 m e impulso 200 a 500 N s; movilidad 35%, cooldown 4 s desde liberacion. Barra visible bajo el estado de habilidades. Bots conservan disparo rapido. VFX recibe alcance confirmado.
- Mierda: derribo con impulso horizontal 160 N s en direccion del movimiento o hacia delante estando quieto; elimina impulso vertical de 40 N s.
- Validacion: 126 tests, lint, typecheck, build y prueba dirigida Chromium de carga/liberacion correctos. Sin nueva partida humana ni pruebas de red. Bundle grande preexistente.

## El Botin L0/L1 - greybox local, pendiente de revision

- Auditoria y plan tecnico en docs/loot; referencia isometrica y GDD preservados como base de distribucion y funcion.
- Segunda arena seleccionable sin sustituir la original: patio octogonal elevado, estaciones N/S, bucle exterior, atajos, cuatro vacios, coberturas y rampas de retorno desde repisas inferiores.
- Colision y render desde vertices compartidos; consultas de suelo, navegacion, respawn y agarre por mapa. Habilidades actuales reutilizadas.
- F6 inspeccion isometrica/superior/libre; evitar apertura accidental del lobby y transparencia global por material compartido.
- Default nuevo mapa 3 bots, 90 s y respawn 3 s; original sin cambios geometricos. Sin mercancías, robos, doradas o peligros dinamicos; multiplayer sigue en pausa.

## Respuesta de apuntado al retroceder

- Giro rapido hacia reticula solo durante disparo de chorro o preparacion/carga de vomito.
- Seleccionar Q/E conserva orientacion de locomocion, por aclaracion del usuario.
- aimTurnSpeed=2 configurable en F2, sin snap ni cambios de velocidad.

## El Botin L2 - normal recogible y transporte

- F contextual recoge una normal con validacion de distancia/vision/estado y propiedad unica.
- Transporte sobre cabeza con dos manos, sin modificar velocidad, salto o habilidades; perdida por derribo, colgado o KO.
- Cuerpo libre Rapier con rebote, movimiento heredado, limite de velocidad y proteccion breve del antiguo portador.
- Recuperacion de vacio/inaccesible/incrustacion y persistencia en repisas; pool de una unidad, reset y cierre de ronda limpios.
- Aviso F y estado de portador; configuracion local F2 y recogida automatica opcional. Bots solo recogen oportunistamente con mismas reglas.
- Mantiene arena original y modos/laboratorios; sin entregas, robo, doradas, spawns multiples ni nuevas pruebas multiplayer.

## Cuenta atras y fiscalizacion de partida local

- Inicio de El Botin con 3-2-1-YA: pausa fisica/reloj durante tres segundos, YA visible al habilitar juego. Reinicios repiten la cuenta.
- Configuracion countdownSeconds validada, default 3 en lobby El Botin; otros mapas/online intactos.
- Instrumentacion solo DEV con ?playtest=1 emite snapshots/metricas de solo lectura para registro local; script explicito scripts/playtest/loot-match.ts graba partida, capturas y muestras, sin modificar reglas.
- Prueba unitaria verifica congelacion y reloj completo de180s. Partida observada y hallazgos se documentan por separado, sin declarar balance aprobado.

## Rampas, objetivos de bots y HUD oculto

- Evita derribo automatico al subir rampas mediante torque de apoyo inclinado, compartido por humano/bots. slopeBalance=2 configurable; golpes y trampa siguen derribando.
- Bots buscan mercancia libre, persiguen portador y se defienden al transportar, sin implementar entregas o robo.
- Rutas respetan paredes/niveles y prueban otra conexion tras falta de avance, sin teletransportes.
- HUD auxiliar vuelve a ocultarse al iniciar/reiniciar/cambiar ronda/revancha; H lo muestra. Oculta barra de vomito durante respawn/estados bloqueados.
- Regla de HUD persistida en AGENTS.md. Sin nueva partida larga, red o paquete.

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

## UI V3 - integracion autorizada (2026-12-30)

Retomada desde fc4d61d sincronizado con Git; entregas normales y puntuacion conservadas. Portada y asistente de cinco pasos V3 conectados a configuracion real y salas P2P de hasta diez humanos. Configuracion solo host, bots sustituidos/restaurados por slot y entrada solo en lobby. Hasta trece participantes totales. UI V3 pasa a ser predeterminada. HUD/Tab/podio y H oculto por defecto conservados; sin cambios de fisica/combate ni mercancias.

Previsualizaciones usan geometria real del juego. Audio no implementado aparece inactivo; reducir animaciones si persiste. Laboratorio Fart y diagnosticos conservados. Fuentes/paleta/arte del usuario; CSS solo .v3-menu. Referencias originales intactas. Ver docs/UI_V3_VALIDATION.md y plan actualizado. Pendiente revision humana; no ZIP, despliegue ni push nuevos.

## Swarm test UI V3 (2026-12-30)

Auditoria solicitada con tres agentes y reproduccion central en 92f7fec: 7/7 pruebas habituales de navegador correctas y siete defectos de borde confirmados (negociacion/heartbeat/expiracion P2P, roster tras preset, reeleccion de modo, teclado y resumen invalido). Ver docs/SWARM_UI_V3_REVIEW.md. Solo auditoria, sin correcciones de producto, ZIP, push ni aceptacion de hito.

## Swarm UI V3 — correcciones

- Corregidos los siete defectos reproducidos de red, roster y menús; sin cambios de físicas, combate ni mercancías.
- Regresiones: 187 tests unitarios y 15 pruebas Chromium aprobados, incluidos diez clientes WebRTC. Ver docs/SWARM_FIX_VALIDATION.md. Pendiente revisión humana; sin ZIP ni push nuevos.

## Respawns seguros

- Margen de suelo aumentado de 0,8 a 1,75 m en arenas y comprobado también en plataforma plana. Los puntos cercanos a bordes/agujeros se descartan.
- Cacas-trampa bloquean por distancia horizontal, incluso sin armar; si no hay punto seguro el personaje espera. Antes la diferencia de altura podía permitir reaparecer encima.
- Hélice original verificada por regresión de empuje/derribo. El Botín conserva marcador estático: no gira ni golpea, pendiente de implementación autorizada.
- 189 tests unitarios aprobados, incluidos dos casos de respawn sin puntos libres. Sin partida humana nueva.

## El Botín — hélice activa

- Tres aspas visibles con collider cinemático y giro sincronizado por snapshot existente, también en P2P.
- Empuje tangencial/derribo acotados, cooldown individual, salto por encima y reset de orientación. Navegación evita entrada al área barrida y respawn la excluye.
- 191 tests unitarios aprobados; regresiones de mercancía actualizan el recuento fijo por el nuevo cuerpo único de la hélice. Sin nuevos cuerpos por tick. Lint, typecheck y build aprobados; advertencia de bundle conservada.
- Pendiente revisión humana de fuerza y circulación; sin ZIP, push ni partida larga nueva.

## Prueba grabada de El Botín con observadores

- Una ronda de 180 s simulados, 2 humanos automatizados y 11 bots. Video WebM/MP4 local, métricas rAF, step, ping/pong y tráfico; tres agentes fiscalizadores.
- Cero errores/desconexiones, 14 entregas y desempate correctos. Detectada política de rutas que permite entrar al radio de hélice; snapshots de alto volumen. Sin modificar producto en esta tarea.
- Medición usa SwiftShader y dos clientes grabando: no representa GPU RTX ni ping Internet. Resultados y límites en docs/loot/PLAYTEST_ROTOR_OBSERVED.md.

## Entrada de mando

- Gamepad API estándar con movimiento analógico y cámara, A/✕ salto, B/○ peo, X/□ recoger, LB/RB habilidades y RT/R2 usar/cargar. Zoom limitado, marcador, HUD y menús operables.
- Zona muerta, flancos y rearme tras foco/conexión; desconectar RT no deja ataque mantenido. Etiquetas cambian al dispositivo activo. Teclado/mouse conservados.
- Sin reglas nuevas de física/combate ni cambios de red: usa PlayerInput existente. Pruebas virtuales locales y de invitado P2P; mando físico y móvil pendientes. Ver docs/GAMEPAD_VALIDATION.md.

## Audio inicial del cliente

Ocho muestras originales de Sound en apps/client/public/sound. Web Audio local para menú V3, sala, rondas, movimiento, habilidades, ambiente, hélice y entregas. Mezcla persistente en Opciones. Sin cambios de simulación. El dash usa aire y el vómito usa agua. Pendientes efectos corporales específicos y revisión humana de mezcla. Prueba breve en tests/e2e/audio.spec.ts.

## Audio de acción

Ocho muestras de Sound para salto, carga de vómito, dash, agarre, caída al vacío, trampa, golpe y aterrizaje. El tono de carga sigue la fracción local. El impacto de dash se estima por proximidad y cambio de velocidad porque el evento no enumera víctimas. Sin cambios de física ni red. Pendiente revisión de mezcla en partida.

## Mejoras del playtest con amigos

- Música original para menú y partida, control independiente de volumen y nuevos efectos de sonido.
- Cámara con mayor rango de inclinación y zoom. Mando con foco azul, A para avanzar y X para volver.
- Se eliminaron las aspas fijas duplicadas en El Botín.
- Partidas grandes con sombras y efectos más ligeros. Orina y vómito comparten una trayectoria de impacto por chorro.

## Rendimiento de la IA en El Botín

El Botín indexa el suelo y los obstáculos por celdas para acelerar las consultas de navegación de los bots.

## Sonidos de ElevenLabs

- 101 archivos elegidos en ElevenLabs para menú, sala, cuenta atrás, habilidades, golpes, KO, trampas, resorte, placas, barra, hélice, botín y final de ronda o partida. Varias tomas alternan al azar sin repetir la anterior.
- Sonidos nuevos: pasos, habilidad lista, KO, aturdimiento, orina sobre un rival, mojón en la cabeza, resorte, placas, borde listo para subir, entrega de un rival, victoria y derrota.
- Ambiente propio para El Botín (alcantarilla) y para las demás arenas (viento).
- Música elegida por el usuario: una canción para el menú, la anterior en Entrenamiento, tres que se turnan en Combate libre y tres en El Botín.
- El salto sigue igual. Los archivos anteriores se conservan en apps/client/public/sound hasta elegir la versión definitiva. Sin cambios de simulación ni de red. Mezcla pendiente de revisión humana.
