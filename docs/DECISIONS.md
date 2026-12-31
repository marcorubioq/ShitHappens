# Registro de decisiones — estado inicial

| ID  | Decisión                                      | Razón / alternativa                                               | Estado                            |
| --- | --------------------------------------------- | ----------------------------------------------------------------- | --------------------------------- |
| D01 | Web nativa, no Unity WebGL                    | Acceso por enlace e iteración; riesgo de físicas complejas        | Elegida para prototipo            |
| D02 | Three.js directo + Rapier WASM                | Control explícito de render y simulación; React solo HUD          | Propuesta, validar H0             |
| D03 | Simulación compartida y servidor autoritativo | Mismas reglas local y online; no confiar en cliente               | Elegida                           |
| D04 | Bots en H2                                    | Playtest sin amigos ni backend                                    | Elegida                           |
| D05 | Ragdoll híbrido incremental                   | Soft body real y active ragdoll completo elevan coste y riesgo    | Validar H1                        |
| D06 | Eliminación por caída, no HP                  | Posicionamiento y fuerzas son el núcleo                           | Elegida para MVP                  |
| D07 | Sin buffs ni autos                            | Validar mecánicas básicas antes de ampliar                        | Elegida                           |
| D08 | Cámara tercera persona elevada                | Facilitar humor visual y lectura; puede requerir oclusión         | Provisional                       |
| D09 | Tres niveles y tres obstáculos                | Blockout reducido con diversidad física                           | Provisional                       |
| D10 | Colyseus en H5                                | Salas y transporte; no resuelve por sí mismo predicción o ragdoll | Propuesta, validar compatibilidad |

## Riesgos principales

- Active ragdoll inestable o caro: evaluar joints limitados, híbrido, visual-only secundarios.
- Desincronización online: servidor autoritativo, snapshots, interpolación y prueba temprana Node; mini spike de red opcional si el usuario lo aprueba antes de H5.
- Movimiento que neutraliza impactos: pruebas de fuerzas externas y tuning de control.
- Arena con zonas inaccesibles para bots: grafo manual y rutas alternativas.
- Rendimiento: medir en PC objetivo; no afirmar 60 FPS sin evidencia.
- Nombre comercial: verificar disponibilidad y marcas antes de publicar; no se ha realizado esa verificación.

Añadir fecha, contexto, opciones, decisión y consecuencias a nuevas entradas. No reescribir decisiones aprobadas silenciosamente.

## D11 — Fundamentos H0 (2026-12-28)

Se valida D02 con Three.js 0.188.0 y Rapier 0.21.0. Se elige `@dimforge/rapier3d-compat` para inicializar el mismo WASM en Node y navegador sin adaptadores distintos. Coste: bundle inicial grande (≈1,87 MB gzip), registrado para optimización posterior.

Node 24.24.0 LTS es la referencia de CI; el runtime instalado Node 26.3.1 también pasa las verificaciones locales. No se modifica la instalación global. TypeScript 6.0.3 se elige por compatibilidad explícita con typescript-eslint 8.77.0 (<6.1); no se fuerza la resolución de peers.

Se añade CCD y soft CCD predictivo de 0,5 m tras medir penetración transitoria excesiva en la caída inicial. No se aumentan iteraciones del solver sin necesidad. Este tuning solo valida el cubo de H0; H1 debe volver a medir para el personaje.

Los workspaces internos exportan fuente TypeScript para bundler y tests; empaquetado de servidor diferido hasta que exista un servidor en H5. La API de simulación queda mínima: no se añaden inputs, bots ni eventos vacíos que no usa H0.

## D12 — Physics Lab H1 (2026-12-28)

Se conserva torso/cápsula dinámico con fuerzas acotadas, control aéreo reducido y menor autoridad de locomoción durante impactos. El salto aplica impulso de energía objetivo y no reescribe velocidad. Se elige equilibrio por torque sin bloqueo de rotación; derribo lo desactiva temporalmente. El equilibrio inicial resultó insuficiente para levantarse: pruebas reales motivan 360 N·m de resorte/límite y damping 60 N·m·s.

Ragdoll incremental: cuatro bisagras de extremidades ligeras (1 kg) con límites ±1,2 rad. Se compararon pasivo, híbrido y activo con 1.800 ticks por modo y cinco impactos. Los tres pasaron el protocolo acotado; no se declara fracaso del experimento activo ni validación de humanoide completo. Híbrido permanece por defecto hasta playtest humano. No se crean colliders duplicados ni soft bodies.

Cámara orbital por arrastre y rueda: permite probar tercera persona sin exigir pointer lock en H1. No hay obstáculos que requieran un sistema de oclusión aún. El panel muestra métricas medidas, no objetivos presentados como resultados; presets versionados se aplican exclusivamente al laboratorio local y reconstruyen sus recursos. Protocolo y resultados en H1_VALIDATION.md.

## D13 — Giro coordinado y salto más ágil (2026-12-28)

El feedback humano detectó giros extraños y demasiado tiempo de vuelo. Se elimina el yaw visual relativo que descoordinaba cara y extremidades. Ahora el torso físico orienta todo el conjunto mediante torque PD acotado y recorrido angular corto, manteniendo impactos y ragdoll.

Se reduce el objetivo de salto a 1,1 m y se añade gravedad efectiva configurable ×1,4 solo para salto voluntario. Se eligen fuerzas por cuerpo en vez de cambiar el paso temporal, la gravedad global o asignar velocidades durante el vuelo. Las trayectorias externas conservan la gravedad original. Los cuatro parámetros nuevos son aditivos en presets v1 para mantener compatibilidad. No cambia el alcance de H1.

## D14 — Interpolación visual del Physics Lab (2026-12-28)

Tras feedback de temblor al avanzar, se añade interpolación entre snapshots de física y se comparte esa pose con la cámara. Se conserva la simulación a 60 Hz y se acepta un tick de latencia visual para evitar presentación escalonada entre frecuencias de render y física. Los resets vacían el historial. La evidencia y los límites del diagnóstico quedan en H1_VALIDATION.md; la revisión visual humana continúa pendiente.

## D15 — Sesión local y bots H2 (2026-12-28)

Se extrae un ciclo de preparación/finalización del controlador de H1 para integrar varios personajes en un solo mundo. Se conserva el controlador y la suite H1 para evitar reglas duplicadas y pérdida de sensación aceptada. La sesión es dueña del reloj y del mundo; cada actor se prepara antes de un único world.step.

Se elige IA simple con snapshots y PlayerInput, muestreo nominal 8 Hz, cola de reacción, objetivo cercano, rodeo, separación y consultas de suelo. No requiere dependencias ni backend; no se añade grafo antes de existir una arena que lo necesite. La semilla controla desempate de lado de rodeo, sin garantías de determinismo Rapier entre plataformas.

Se usan grupos de colisión por personaje para permitir choques entre actores y excluir autocolisión del ragdoll. Respawn reutiliza cuerpos y anula historial visual mediante generación de vida; selección de punto valida suelo y separación. Se verifican cuatro participantes durante 180 s simulados, además de respawn individual y contacto real entre torsos. El playtest humano queda pendiente de revisión, no se atribuye a la automatización.

## D16 — Combate compartido H3 (2026-12-28)

Se añade CombatSystem independiente de UI para aplicar las mismas restricciones a humano y bots. Fuerza continua del chorro se aplica después de preparar locomoción para no ser borrada. Vómito usa cono y raycast con inmunidad posterior al stun; trampas son datos acotados por dueño y consumibles, no rigidbodies; dash usa impulso y CCD.

Para separar apuntado/disparo y cámara, botón izquierdo canaliza, derecho vomita, y cámara usa botón central o Alt + izquierdo. Se mantienen alternativas E/V y HUD pulsable. Las señales son geometrías procedurales silenciosas, no fluidos ni partículas físicas. Se registra configuración con unidades y se valida antes de recrear la sesión local.

El dash inicial de 10 m/s superaba la distancia objetivo (≈5,5 m hasta frenar). Una medición con 8 m/s dio 4,042 m desde reposo en suelo libre; se adopta ese valor y una regresión de distancia. Spawn ahora descarta trampas enemigas cercanas. No se inicia arena H4 ni online, y el balance humano permanece pendiente.

## D17 — Aproximación de líquido en tiempo real (2026-12-28)

El usuario autorizó líquido visual balístico con caída y salpicaduras para el orine. Se elige pool CPU limitado con superficie conectada y gotas instanciadas, conservando historia de emisión, para equilibrar continuidad visual y coste en WebGL2. No se implementa SPH/PBF, presión, volumen conservado ni refracción de pantalla. Las partículas no intervienen en fuerzas/colisiones de gameplay; Rapier y las cuatro habilidades conservan sus reglas.

Pausa y menú congelan el delta del efecto para no seguir emitiendo al detener simulación. Gen de vida limpia gotas antiguas, y los slots reutilizados verifican serial antes de conectar geometría. El acabado se afina tras inspección visual y se documenta como prototipo, pendiente de revisión humana.

## D18 — Vómito viscoso sobre el modelo balístico (2026-12-28)

Tras aprobar el orine, el usuario pide un vómito más desagradable. Se reutiliza el modelo visual con perfil independiente: ráfaga concentrada, grumos de colores, hilos y manchas efímeras. Se evitan nuevos cuerpos físicos y un solver volumétrico; las tres instancias compartidas y los pools limitan coste y memoria. No cambia la autoridad del combate ni el acabado del orine. La revisión humana del vómito sigue pendiente.

El usuario pide corregir el abanico plano y conservar restos que reboten. Se sustituye el abanico cosmético por sección circular estrecha y se separa la comida del líquido: su reposo y vida de 4,5 s requieren un pool propio con rebote/fricción. Son consultas de suelo simples sin nuevos cuerpos Rapier; un cuarto mesh instanciado limita el coste. No se cambia el cono autoritativo de combate.

## D19 — Laboratorio de peo independiente (2026-12-28)

El usuario solicita expresamente un nuevo laboratorio con plataformas/objetos, sin modificar el vómito. Se crea una entrada independiente ?lab=fart y un mundo local que reutiliza CharacterSimulation. Las plataformas son fixtures de esta prueba, no un avance a arena H4. FartAbility publica eventos; FartVFX recibe sockets/disparos sin importar la física. El peo del combate normal mantiene su configuración previa.

Se eligen billboards procedurales instanciados y pools limitados en lugar de un solver de gas volumétrico. Ondas de torus y líneas aportan impacto/velocidad; un resorte visual separado produce compresión y recuperación. La distorsión se implementa como pase opcional apagado por defecto. El impulso único, cooldown, carga aérea, CCD y presupuestos de velocidad previenen acumulación ilimitada sin asignaciones de velocidad. Presets JSON completos y validados se aplican en vivo. Ver FART_VFX_LAB.md para límites y pruebas.

## D20 — Arena por datos y bordes vulnerables (2026-12-28)

H4 autorizado. Se mantiene la plataforma plana como escenario de entrenamiento y se añade arena vertical por defecto. Geometría, spawns, peligros y grafo residen en shared para que render/física coincidan. Los pequeños descansos de las rampas permiten una subida física sin escalar un labio vertical; la navegación distingue pisos superpuestos. Los KOs se resuelven por kill plane y se atribuyen al último impacto efectivo de la misma vida durante seis segundos, sin iniciar el ciclo de partida de H6.

El usuario solicita quedar colgado y poder subir después de tres segundos, sin cuenta atrás. Se elige soporte físico temporal con articulación y subida por impulsos, separado de manos visuales. Los tres ataques solicitados pueden golpear el agarre y soltarlo; caca sigue siendo trampa. Tras soltarse se bloquea brevemente el reagarre para conservar el efecto del ataque. Las configuraciones de impulso permanecen fuera de la interfaz normal, disponibles en herramientas de desarrollo. H5 y publicación requieren autorización posterior.

## D21 — Cámara de persecución por intención y carrera más ágil

El usuario autoriza una cámara detrás y más velocidad. Se sigue la dirección elegida al moverse, evitando copiar el bamboleo físico o el apuntado en reposo. Se fija el marco de movimiento por combinación de teclas para evitar que el seguimiento automático transforme un strafe en círculos. Se conserva mirada manual y se añade recentrado C/botón. Ante oclusión se desvanece el terreno en vez de acercar la cámara de golpe; materiales restaurados al salir.

Se suben velocidad/aceleración a 6,5 m/s y 30 m/s², con respuesta 7 s⁻¹; se mantiene locomoción por fuerza, límites compartidos con bots y prioridad de impactos. El balance nuevo se mide y se repiten rutas, peligros y estabilidad. El desenlace de una pelea de bots no se usa como requisito de que un bot específico llegue a la cima; esa capacidad conserva su prueba física aislada. H4 sigue pendiente de playtest.

## D22 — Cámara manual y habilidades de teclado

El giro automático de 180° al retroceder resulta incómodo para el usuario. Tras revisar referencias, elige órbita con botón derecho y corrige su propuesta de acciones a Q/E/R/Shift. Se elimina la autorrotación, no solo su velocidad: yaw cambia por ratón, petición C o reset/respawn. Se mantiene seguimiento de posición/altura y transparencia de obstáculos. El ratón apunta al soltar derecho, y no dispara habilidades. R se reserva a trampa; reinicio mediante interfaz. WASD conserva todas sus direcciones. No cambian física, velocidad ni hitos.

Antes de cerrar, el usuario propone seleccionar Q/E/R y ejecutar con izquierdo. Se adopta selección local visible y clic de uso: canal mantenido para orine, pulsación única para vómito/trampa; Shift inmediato. Sin selección inicial no se dispara. Esto mantiene libre el botón derecho para cámara y no mezcla selección con consumo de cooldown. La corrección sustituye la propuesta transitoria de habilidades solo de teclado.

## D23 — Más espacio y huecos reales, sin rampas

El usuario pide quitar la rampa, ampliar y añadir agujeros interiores. Se elige una base de 32 × 32 m con cuatro huecos y corredores, retirando ambas rampas/descansos. Se conservan alturas y agarre; salto/agarre da acceso sin añadir escaleras ni teletransporte. Un suelo continuo invisible invalidaría las caídas, por lo que render, colliders, consultas de altura, navegación y partículas usan la misma definición de tramos sólidos. El escenario plano/laboratorio independiente se conservan.

Los bots prueban direcciones transitables al evitar un obstáculo: dirigirse siempre al centro ya no es seguro. Los spawns exigen margen de suelo. Se reemplazan regresiones específicas de rampas eliminadas por pruebas de vacío real, caída, acceso por salto/agarre y respawn. H4 continúa pendiente de revisión humana; H5 no iniciado.

## D24 — Modo de interfaz reducida

El usuario solicita ocultar la UI excepto habilidades. Se adopta H y un botón visible, manteniendo CombatHud funcional y un control pequeño de restauración. El menú permanece accesible con Escape. Es una preferencia local de presentación, sin persistencia entre recargas ni cambios físicos; los formularios conservan su entrada de texto. H4 sigue pendiente de revisión humana.

## D25: Torpeza con peso

El usuario pide torpeza sin sensación espacial. Se aumenta gravedad de -9,81 a -16 m/s², reduciendo aceleración de 30 a 24 y control aéreo de 0,2 a 0,1; velocidad 6,5 m/s conservada. Se compensa equilibrio por carga gravitatoria para evitar que el ragdoll quede tumbado. Fricción y damping mantienen valores anteriores: aumentar fricción perjudicaba recuperación. Subida y trampolín conservan altura mediante impulsos, sin teletransporte. H4 pendiente de playtest humano.

## D26: intención clara conservando peso

El usuario autoriza comenzar por movimiento y salto. Se aumenta la respuesta hacia velocidad objetivo a 9 s⁻¹ y el límite de frenado al invertir a ×1,25; no se aumenta velocidad máxima ni control aéreo. Se añaden márgenes de 100 ms tras borde y 120 ms antes de aterrizar, consumidos una sola vez. Un impulso externo cancela memoria para que no se convierta en salto asistido accidental. Los parámetros se comparten con bots y se exponen en debug. Aterrizaje visual, apuntado y cámara quedan para revisión posterior; no se avanza a H5.

## D27: más alcance del meao

El usuario pide mayor rango. Se aumenta peeRange de 4 a 6 m, un 50 %, sin cambiar fuerza ni cooldown. El render existente escala velocidad con este valor, evitando duplicar configuración o modificar vómito. Se prueban empuje a 5,5 m, ausencia de empuje a 6,5 m, obstáculos y longitud del arco visual. Pendiente balance humano.

## D28: caca aérea como golpe vertical y salto de rebote

El usuario pide saltar sobre otro, dejarle un mojón, derribarlo y obtener doble salto, incluyendo rivales colgados. Se reutiliza R + clic: trampa al estar apoyado y golpe vertical corto en aire. Se evita añadir otra tecla; solo un acierto concede el rebote. Cooldown compartido y una tentativa por vuelo limitan el encadenamiento, con rechazo de víctimas caídas o inmunes. No se añade un proyectil de largo alcance: la detección inmediata exige estar encima y respeta techos/pisos.

El rebote usa un impulso acotado que conserva momentum horizontal y no rearma el dash. Contra agarres se suelta la articulación y se empuja hacia fuera usando la relación torso/ancla. KO conserva la atribución existente. El mojón cosmético sigue cabeza/rotación y expira; no crea colliders. Los bots usan la misma acción. H4 pendiente de revisión y balance humano.

## D29: mojón únicamente al descender

El usuario elige solo al caer para limitar abuso. Se exige velocidad vertical menor que -0,1 m/s antes de activar; pulsaciones ascendiendo o en el ápice se ignoran sin gasto ni memoria. HUD y bots usan el mismo umbral compartido. Se conservan cooldown, intento por vuelo, radio, derribo y rebote; no se implementan las otras sugerencias de balance no elegidas.

## D30: saltar sobre cabeza con R seleccionada

El usuario reemplaza clic por selección R y pide dirigir el segundo salto. Se representa selección como señal persistente headPoopArmed para humanos/bots. Se activa al descender cerca de una cabeza, sin consumir nada al caer sin objetivo; el alcance vertical de contacto baja a 0,6 m. Se conservan cooldown y una bonificación por vuelo. Cambiar habilidad desarma.

El rebote habilita control aéreo de movimiento 0,65, exclusivamente tras acierto; el salto normal conserva 0,1. Se aplican fuerzas, sin corregir velocidad por asignación ni aumentar gravedad/tiempo de vuelo. El impulso externo cancela ese refuerzo para preservar knockback. Trampa terrestre sigue en clic. H4 pendiente de playtest humano.

## D31: conectar el peo completo a la arena

El usuario informa que perdió los efectos del peo. Se verifica que la arena solo dibujaba un anillo de dash y FartVFX seguía limitado al laboratorio independiente. Se reutiliza ese módulo y su animación mediante un adaptador de eventos confirmados, en vez de duplicar partículas o cambiar la habilidad física. Se retira el anillo de dash simple para evitar ondas superpuestas. Deduplicación, generación de vida y delta de efectos gestionan repetición, respawn y pausa. Sin nueva configuración visible ni cambios de cámara.

## D32: corregir la partida sin repetirla todavía

El usuario autoriza corregir los problemas del informe y pide girar al desplazarse hacia atrás; después indica que no se repita la prueba hasta que lo solicite. Se elimina la prioridad constante del cursor sobre el heading, reservándola a ataques válidos. Se mantienen fuerzas y torque físico.

Se priorizan estados claros en HUD reducido, cámara de respawn que conserva órbita, recuperación con asistencia física y salida del ciclo, corredores laterales de 2 m e IA con combate durante navegación/rangos compartidos. Para R se añade señal de alineación, sin nerfear potencia por la única partida automatizada; Shift gana prioridad explícita y conserva el control del rebote propio.

Se harán solo revisión de código, formato, tipos y build en esta entrega. Vitest, Chromium y una nueva partida quedan pendientes hasta nueva solicitud del usuario; no se atribuyen resultados anteriores a estos cambios. H4 no se marca aceptado.

## D33: quitar cubos y repetir la partida grabada

El usuario solicita retirar los cubos centrales y autoriza explícitamente otra sesión de tres minutos con la misma modalidad. Esto levanta la pausa de pruebas para esta tarea. Se elimina la geometría y todas sus dependencias físicas/de navegación/agarre, se bajan barra y spawns y se conserva el resto de la arena. No se reconstruyen apoyos invisibles para mantener pruebas antiguas.

La fase de exploración del piloto se adapta al centro plano y se añade una órbita manual para contrastar el respawn. No se atribuyen cambios de métricas solo al mapa: también entran las correcciones anteriores. Ambas grabaciones se conservan y no se repite automáticamente otra partida tras los resultados.

## D34: paquete Windows sin instalacion de Node

El usuario pide compilar para probar facilmente en otros PCs. Se adopta ZIP con build web y lanzador pequeno .NET Framework/WinForms: archivos estaticos en loopback y navegador del equipo. Puerto libre, licencias incluidas y sin runtime Node/Electron. No agrega multiplayer ni servicios instalados. Ejecutable sin firma; prueba humana en otros PCs pendiente.

## D35: checkpoint y animación procedural con física independiente

El usuario autoriza arreglos de la segunda ronda y animaciones, solicita guardar primero punto de control y luego pide no empaquetar hasta indicarlo. Se crea commit local 57fc775 y etiqueta checkpoint/h4-before-animation antes de implementar esta capa. El ZIP distribuible no se regenera; no se publica ni se fuerza ninguna rama remota.

Se adopta animación procedural por estados sobre el modelo original: permite pasos, salto, caída y ataques sin introducir ahora assets FBX sin licencia ni imponer root motion a Rapier. La anticipación de salto es compresión visual al despegar y no retrasa la respuesta física. El ragdoll domina al perder control; un rig GLB y animaciones elaboradas quedan para una etapa artística posterior.

Se alinea dash con intención en vez de yaw físico y seguridad bot con ese mismo rumbo. Trampas superpuestas no encadenan otro derribo durante recuperación; se reutiliza protección breve existente al levantarse. R conserva potencia y radio, mejorando aproximación de IA según cooldown. Gas de arena más breve/menos opaco y desvanecido cerca de cámara, sin cambiar el laboratorio.

## D36: duplicar presión del meao

El usuario lo siente débil. Se duplica peeAcceleration de 12 a 24 y se mide desplazamiento con la misma física y frenado, evitando introducir stun o borrar velocidad del objetivo. El valor sigue configurable en F2. No cambia rango, cooldown, visual ni empaquetado.

## Gestos interrumpibles y manos tangenciales (H4)

Se conserva animación procedural sobre el placeholder actual. Los gestos secundarios leen la simulación y contexto del render; no generan root motion ni bloqueos de input. El agarre utiliza facing fijado por grabLedge para calcular la tangente, evitando separación en X global que superponía manos en bordes orientados sobre X. Palmos independientes del squash/rotación del torso mantienen contacto estable. No cambia la física del agarre.

## Modo de carga local para grabación

El usuario autoriza una grabación de dos minutos con doce bots. Se admite una opción explícita de prueba local (stressTest), limitada a doce bots; el menú de desarrollo la ofrece con ?stress=12. Entrenamiento normal continúa limitado a tres bots. Los puntos adicionales existen únicamente en esta sesión y no agregan geometría ni reglas. No cambia el alcance del MVP ni se avanza a multiplayer.

## Doce bots permanentes y trampas de mapa

Nueva autorización del usuario sustituye el límite local de tres bots y el modo temporal de carga: doce por defecto en cliente/simulación/distribución, hasta doce válidos. Se conservan cantidades menores como diagnóstico. Cuatro placas impulsan hacia huecos existentes y la hélice pasa de obstáculo decorativo pequeño a barrido de 6 m con derribo tangencial limitado. Se usan impulsos físicos con cooldown por actor, nunca teletransporte, cambios de controles ni bloqueo infinito cada tick. Sin nuevos mapas o sistemas de progresión. El usuario autoriza expresamente regenerar ZIP tras estos cambios.

## Lobby, rondas y podio locales antes de online

El usuario autoriza expresamente el ciclo completo local: parámetros de rondas/tiempo, marcador Tab, final/podio, revancha y revisión de respawn/agarre. Se implementa esa parte de presentación y flujo sin iniciar multiplayer/servidor ni marcar un hito aceptado. Tres rondas de dos minutos son valores iniciales editables, no balance validado.

KOs acumulados definen ganador, menos caídas desempata; empate exacto comparte puesto, coherente con el criterio original. El podio muestra hasta tres personajes en orden visual estable y comunica empates. Espera de respawn reducida a dos segundos y cámara de arena durante muerte, sin inmunidad nueva. Se mantiene agarre físico con captura gradual para evitar el salto del joint inicial. H muestra auxiliares; HUD relevante permanece visible y Tab abre clasificación.

## Elección P2P en lugar de servidor de juego dedicado

El usuario pregunta por P2P y aprueba implementarlo. Se inicia H5 con dos jugadores mediante WebRTC, autoridad de física/combate en el navegador creador y señalización mínima con ws. Esto sustituye Colyseus para esta etapa por autorización expresa; no es un servidor autoritativo remoto ni se presenta como tal. Cuatro humanos, migración de host, predicción/reconciliación y despliegue quedan fuera de esta primera entrega.

El límite de sala es dos humanos más dos bots. Los doce bots predeterminados se conservan en local; evita escalar ancho de banda y CPU del anfitrión sin medir. La señalización escucha loopback por defecto, valida Origin, limita payload/frecuencia/capacidad y no almacena datos en disco. La salida de cualquiera cierra la sala y devuelve el otro al lobby. STUN/TURN e infraestructura pública necesitan validación en redes reales antes de entregar enlace a amigos.

## Cámara estándar antes de revisar habilidades

Tras feedback de playtest, el usuario aprueba implementar primero cámara al mover el mouse, WASD relativo y rueda con zoom corto. Se sustituye mantener botón derecho por Pointer Lock con clic de entrada consumido; Escape libera y H permite acceder a auxiliares. Primera revisión preserva asignación Q/E/R + clic y Shift; no anticipa el cambio de combate propuesto. La apertura de vista durante respawn sigue fuera del rango de zoom de juego 5–8 m.

## Cámara/disparo sin bloqueo por permisos

Reporte del usuario: cámara y disparos inaccesibles. Se solicita captura al iniciar y se añade recuperación cuando Pointer Lock no está permitido. Preferir una degradación funcional dentro de la ventana a bloquear a la vez cámara y ataques. Se conserva clic de recaptura sin disparo en modo capturado; asignación Q/E/R + clic todavía vigente.

## Confinamiento permitido por navegador

Se implementa el confinamiento solicitado con Pointer Lock; no existe en esta aplicación web una API para impedir que un cursor visible salga de un rectángulo del escritorio. Se conserva Escape como liberación obligatoria del navegador y se solicita clic al volver de Alt+Tab. El fallback de compatibilidad sigue disponible, con límite explícito de no poder confinar si el navegador rechaza Pointer Lock.

## El Botin: fase L1 local y fuente espacial

Usuario autoriza conservar el original y una segunda arena segun su referencia isometrica aprobada. Se nombran fases L0-L13 para evitar confundir H5 online preexistente. Solo L0/L1 autorizados ahora. Geometria con prismas convexos parametrizados por pieza y unidad H=1.4 m, no una copia de los globals del original. Se mantienen todos los sistemas de fisica/combate y el grafo se adapta mediante datos. Los peligros futuros son estaticos; las estaciones son placeholders visuales no solidos y no puntuan.

Se anaden repisas inferiores recuperables exigidas por GDD, bajo los vacios de referencia. Primer recorrido fisico detecto pendiente de retorno demasiado agresiva; longitud aumentada a 7.42 m (aprox.17.7 grados) sin cambiar fuerzas del personaje. Greybox conserva scoring KO de prueba hasta fase de entregas. Sin red, ZIP ni playtest grabado nuevo.

## Giro rapido solo durante el ataque

Correccion expresa del usuario: seleccionar una skill no debe orientar hacia la mira. Se retira aimHeld introducido para la seleccion; CombatSystem.control conserva prioridad de apuntado solo para canal/preparacion/carga o ataque valido que empieza. Se mantiene aimTurnSpeed=2 por torque. Movimiento normal, geometria y fases de El Botin sin cambios. No se modifica networking ni se inicia L2.

## L2 autorizado: una mercancia de prueba

Se implementa una sola normal para validar recoger/transporte/perdida antes de scoring y spawns multiples. No se utiliza la trampa de combate como mercancia: su identidad y fisicas son independientes. La carga no pesa sobre el actor; collider desactivado y pose visual con manos. Caida/rebote usa Rapier, no interpolacion como autoridad. Proteccion solo al antiguo portador evita recogida instantanea propia sin bloquear rivales.

Orden de actor lexicografico decide F simultaneo en esta fase. Si un golpe deja derribado al actor en el mismo tick, la invalidacion impide recoger. Antes de agregar entregas/robo se ampliara el orden de eventos segun GDD. Recuperacion no elimina objetos accesibles por antiguedad; conserva repisas. Se reutilizan cinco marcas, seleccion circular simple para reponer una unidad inaccesible, no el spawn manager ponderado de L4.

## Cuenta inicial pedida en el playtest de 3 minutos

Se aplica countdown de3s al mapa en revision, El Botin, sin cambiar RoundMatch ni protocolos. Los180s cuentan desde YA. Para fiscalizacion se usa agente independiente y datos/imagenes capturados; humano es asistido por script con inputs ordinarios, no playtest humano. Cualquier bloqueo del ayudante se separa de fallos de bots y no se alteran reglas durante la partida para ocultarlo.

## Corregir causa del derribo en rampa sin inmunizar personajes

Reproduccion antes del cambio:6/24 recorridos fallan sin combate. Se mantiene geometria y controlador dinamico; normal de contacto permite reforzar torque de equilibrio solo sobre pendientes y con control. No se eleva umbral de derribo global ni se suprime ragdoll; golpes y trampa conservan prioridad.

La autorizacion actual permite objetivos basicos de botin antes de implementar entregas: bots buscan normal y disputan portador, conservando reglas compartidas. La deteccion de atasco no teletransporta: penaliza temporalmente una conexion y recalcula. No incluye robo, inodoros funcionales ni estrategia completa de L7. HUD oculto al inicio se vuelve regla permanente y se verifica tras haber usado H.

## Entrega autorizada - ZIP P2P10 sin UI V3 (2026-12-29)

El usuario solicita pausar la integracion visual V3 y empaquetar la interfaz anterior para probar con amigos, maximo 10 humanos. Autoriza incluir servidor portatil. El Botin L2 debe funcionar en P2P. No se incorporan nuevas mecanicas ni cambios de fisica/combate.

- Hasta 10 humanos (anfitrion + nueve invitados), slots estables, entradas solo en lobby y bot en el mismo personaje cuando se desconecta un invitado. Capacidad online inicial 10; cada humano reemplaza un bot. Local conserva hasta 12 bots.
- Menu anterior con URL de senalizacion persistida, roster real y configuracion del anfitrion. HUD/podio conservados; auxiliares ocultos por defecto. UI V3 pendiente.
- Protocolo 2 incompatible con ZIP anteriores: todos deben usar esta version y el mismo servidor de salas.
- Windows: Servidor.cmd solo en un PC; todos abren Jugar.cmd (Jugar.exe alternativo), introducen ws://IP:8787/signal y comparten codigo. Incluye runtime y licencias, sin instalar Node.js. No modifica firewall/router ni despliega servicios.
- Internet exige conectividad al servidor (VPN compartida o puerto accesible). NAT restrictivo puede requerir TURN configurado; no se incluye un relay ni se afirma prueba entre redes reales.
- Ver docs/P2P10_PACKAGE_VALIDATION.md para resultados y limites. No marcar H5 aceptado ni continuar UI V3 sin retomar el encargo.

## UI V3 - integracion autorizada (2026-12-30)

Retomada desde fc4d61d sincronizado con Git; entregas normales y puntuacion conservadas. Portada y asistente de cinco pasos V3 conectados a configuracion real y salas P2P de hasta diez humanos. Configuracion solo host, bots sustituidos/restaurados por slot y entrada solo en lobby. Hasta trece participantes totales. UI V3 pasa a ser predeterminada. HUD/Tab/podio y H oculto por defecto conservados; sin cambios de fisica/combate ni mercancias.

Previsualizaciones usan geometria real del juego. Audio no implementado aparece inactivo; reducir animaciones si persiste. Laboratorio Fart y diagnosticos conservados. Fuentes/paleta/arte del usuario; CSS solo .v3-menu. Referencias originales intactas. Ver docs/UI_V3_VALIDATION.md y plan actualizado. Pendiente revision humana; no ZIP, despliegue ni push nuevos.
