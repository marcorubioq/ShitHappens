# Arquitectura propuesta

## Implementación H0 (2026-12-28)

Los cuatro workspaces están creados. `shared` define `PhysicsConfig` validada y
`SimulationSnapshot` serializable; `simulation` expone `GameSimulation` y
`FixedStepper`. El render consume snapshots por copia y nunca modifica cuerpos.
La API H0 usa `create`, `step`, `snapshot`, `reset` debug y `dispose`; inputs y
eventos se incorporarán cuando existan sistemas que los consuman.

El acumulador limita delta a 0,25 s y trabajo a 8 ticks por frame, descartando
backlog excesivo. Pausa y visibilidad descartan tiempo acumulado. El cliente
libera recursos al salir y durante HMR. Render sin interpolación en H0; el reloj
de física permanece separado del render.

ESLint prohíbe imports de render/UI en shared y simulation. La simulación se
verifica también con un tsconfig sin biblioteca DOM. `apps/server` reserva su
workspace, sin listener, transporte ni salas. Los paquetes internos se consumen
como fuente TypeScript; la distribución standalone se resolverá al crear el servidor.

## Stack

TypeScript strict + npm workspaces, Vite, Three.js (WebGL2), React UI, Rapier 3D WASM, Node LTS, Colyseus (H5), Vitest, Playwright, ESLint, Prettier, GitHub Actions. Elegir versiones compatibles y fijar lockfile en H0. Validar Rapier en navegador y Node antes de avanzar.

## Estructura objetivo (crear solo lo necesario por hito)

```
apps/client/src/{rendering,camera,input,effects,audio,networking,ui}
apps/server/src/{rooms,networking}
packages/simulation/src/{physics,characters,abilities,bots,arenas,gameplay}
packages/shared/src/{config,protocol,types}
assets/{characters,environments,textures,audio}
docs/
prompts/
.github/workflows/
```

## Dependencias y ejecución

- shared: contratos, tipos, datos y configuración; sin dependencia de UI o red.
- simulation: Rapier, estado de partida, inputs, abilities, bots, arenas; no DOM/React/Three. Usa identificadores estables y eventos de gameplay serializables.
- client: entrada humana, cámara, HUD, render, efectos. Consume snapshots/eventos. LocalGameSession usa la simulación local. OnlineGameSession se incorpora en H5.
- server: salas Colyseus, validación y autoridad. Usa el mismo paquete simulation. Los bots online se ejecutan en el servidor.
- Evitar dependencia circular. Sin duplicación de reglas.

## Contrato conceptual (refinar en H0)

PlayerInput: tick/seq, movimiento normalizado, dirección de apuntado normalizada, held (chorro), pressed (salto/vómito/trampa/dash). Inputs discretos se consumen una vez por tick, no cada frame; validar NaN, límites, frecuencia y secuencias. Cámara no se replica como autoridad.
GameSimulation: init(config, arena, seed), step(fixedDelta, inputs), snapshot(), drainEvents(), dispose(). Distinguir estados persistentes de eventos de un solo uso. Mantener la API mínima y probarla.

## Tiempo

Simulación 60 Hz inicial (1/60 s), render independiente, interpolación de snapshots locales si es necesario. Acumulador con delta máximo y límite de substeps para evitar spiral of death. Pausa local y visibilidad de pestaña gestionadas explícitamente. Online: servidor no depende de requestAnimationFrame ni del reloj del cliente.

## Online

Objetivo inicial: tick 60 Hz, snapshots ~20 Hz ajustables; cliente manda inputs, servidor verifica colisiones, cooldown, knockback, KOs, puntajes y respawn. Interpolación remota; predicción y reconciliación del cuerpo principal si aportan calidad. No asumir determinismo de ragdolls. Probar dos clientes antes de cuatro. Definir qué articulaciones son relevantes para el gameplay; deformación visual local. Eventos con IDs para no duplicar efectos. Pruebas de desconexión y reconexión, 80–150 ms RTT artificial y variación; documentar latencia real. No confiar en puntuación ni fuerza enviada por cliente.

## Rendimiento

Objetivo 60 FPS local 4 participantes en hardware de referencia. Medir FPS, frame time, coste de step y cuerpos activos. Limitar partículas y joints; pooling donde demuestre valor. Liberar WASM/recursos WebGL al salir. Física de fluidos visual, no cada gota como rigidbody.

## Publicación

Frontend estático (Cloudflare Pages como candidato); servidor Node con WebSockets en alojamiento compatible cuando llegue H5. GitHub privado inicialmente. Probar HTTPS/WSS y CORS en H6. Sin gastos ni despliegues públicos automáticos.

## Implementación H1 (2026-12-28)

`CharacterSimulation` encapsula un torso, cuatro extremidades articuladas, entrada `PlayerInput`, estados físicos, fuerzas de locomoción y snapshots. `createLabWorld` comparte inicialización WASM y suelo con el spike de H0, conservado para regresión. Las transiciones no crean colliders adicionales; reset reposiciona los cinco cuerpos y limpia velocidades, fuerzas, timers y secuencias. Dispose libera el mundo completo.

El cliente resuelve WASD contra el yaw de cámara y emite un input nuevo por tick. JumpPressed se consume una vez; simulation valida números, normalización y secuencia. La simulación desconoce DOM y cámara. El controlador usa fuerzas y torque; `setLinvel` y transformaciones solo aparecen en respawn/reset.

Entrada, cámara, personaje visual, render, panel y simulación están separados por módulos. El personaje visual aplica elasticidad únicamente a su malla. El panel reemplaza el mundo local con configuración validada y libera mundo, listeners y render anteriores; no existe una sala online sobre la que aplicar presets. Los cambios de configuración son explícitos y reinician el laboratorio.

La detección de suelo usa cinco rayos filtrados a geometría no dinámica y normal ascendente, distancia ajustada a la orientación de la cápsula y bloqueo durante la salida del salto. En recuperación se exige suelo y velocidad moderada; en este lab no existen techos ni obstáculos superiores. H1 usa grupos de colisión que excluyen colisión entre piezas del propio personaje; deberán adaptarse al introducir varios participantes en H2.

## Presentación suave H1 (2026-12-28)

El render interpola los dos últimos snapshots con la fracción residual del acumulador. Posiciones y velocidades visuales usan interpolación lineal; rotaciones de torso/extremidades usan slerp por arco corto. Cámara y personaje comparten la misma pose de presentación, con un tick de latencia visual; gameplay y UI consultan el estado físico actual. Reset, pausa/reanudación, visibilidad y configuración vacían el historial de presentación. Los colliders debug representan el tick físico actual y pueden mostrar hasta un tick de adelanto respecto a la malla.

## Implementación H2 (2026-12-28)

LocalGameSession posee un mundo Rapier y 1–4 instancias del controlador de personaje. Cada tick obtiene PlayerInput humano/IA, llama a prepareStep para todos, avanza el mundo una sola vez y llama a finishStep. CharacterSimulation standalone conserva su step de H1; un actor compartido no puede avanzar el mundo por su cuenta. Dispose de sesión libera el mundo una sola vez.

BotBrain solo percibe snapshots y consultas de suelo y devuelve PlayerInput normalizado. La IA decide a 5–10 Hz configurables (8 Hz nominales, 7,5 Hz efectivos por cuantización por defecto) con cola de reacción. Nunca cambia cuerpos ni transforma posiciones. Datos/configuración/debug viven en shared; bots y sesión no importan DOM/Three/React.

Grupos físicos: bit 0 identifica todos los participantes para el suelo (bit 1); bits 2–5 identifican cada personaje. El filtro excluye el propio bit e incluye los demás y el suelo. Torso y cuatro extremidades usan el mismo grupo del actor. Hay una prueba con contacto real entre torsos.

TrainingSnapshot agrupa participantes, opciones, estado de respawn, generación y datos de IA. El render mantiene una malla por ID, interpola todos los personajes y solo sigue al humano con la cámara. Cambiar generación fuerza pose nueva para evitar interpolar teletransportes de respawn/reset. Menú, pausa y visibilidad detienen el avance y limpian inputs.

La sesión elige respawn entre puntos interiores con suelo y separación suficiente. Reutiliza los cuerpos del actor y limpia estado completo. La plataforma plana de H2 no requiere grafo de navegación; geometría vertical/obstáculos y reglas de combate se incorporarán en sus hitos autorizados.

## Combate H3 (2026-12-28)

`CombatSystem` y `CombatGeometry` mantienen las reglas de habilidades fuera del render/UI. PlayerInput añade apuntado horizontal normalizado y botones de habilidad; los campos son opcionales para compatibilidad con ejercicios H0/H1. Se validan secuencias, números y booleanos. Ambos orígenes (humano/bot) usan la misma autoridad de sesión y configuración.

Orden de tick: preparar movimiento con escala de canal/stun vigentes; resolver preparación, impactos, fuerzas continuas y trampas; avanzar un único world.step; finalizar estados físicos y respawn. Las fuerzas de chorro se añaden después del reset de fuerzas del controlador. Los impulsos no se convierten en teletransportes ni asignaciones de velocidad. El stun inhibe control en el siguiente tick y cancela canal/preparación al resolver golpe.

TrainingSnapshot añade datos de cooldown/canal/stun/inmunidad, trazas de chorro, trampas y eventos visuales breves. CombatView solo dibuja geometría y libera sus recursos; no crea cuerpos ni comparte partículas por red. Cooldowns/trampas se limpian por vida y al reiniciar; el spawn considera trampas cercanas. Config de combate se valida en shared y se aplica reconstruyendo toda la sesión local.

## Líquido visual de H3 (2026-12-28)

CombatView delega el chorro a rendering/liquid: LiquidModel (pool balístico independiente a 120 Hz), LiquidCollision (consultas visuales de suelo/cápsulas/mallas estáticas explícitas) y LiquidView (dos InstancedMesh compartidos). La geometría conecta parcelas vecinas solo si coinciden dueño y serial del slot, evitando puentes entre partículas reutilizadas.

El efecto consume trazas de combate y poses interpoladas, sin escribir en Rapier. Las gotas mantienen velocidad propia al girar y terminan su recorrido después de soltar. El render de partículas se interpola entre subpasos; pausas/menú usan dt=0 y reset/respawn limpian historial por generación. La escena libera los recursos GPU del efecto. No hay solver volumétrico, simulación de presión ni red de partículas.

VomitView consume cada evento de vómito una sola vez y reutiliza LiquidModel con perfil de dispersión, concentración y pulsos. Mantiene un pool independiente de 1.280 partículas y 96 manchas, dibujado con tres InstancedMesh. Los campos opcionales del emisor tienen perfil neutro compatible con el orine; una regresión compara sus partículas. Los contactos y manchas son visuales y no modifican CombatSystem.

La revisión tubular añade roundSpray opcional: distribución circular en posición y velocidad, sin alterar el perfil por defecto. FoodModel integra hasta 192 restos a 120 Hz, gravedad 16 m/s², restitución 0,36 y amortiguación horizontal 0,48. Solo contactan con la plataforma acotada. Un cuarto InstancedMesh dibuja trozos poliédricos, con giro y reducción final. Los pools se limpian por dueño/generación o globalmente al reset y se liberan al salir.

## Fart VFX Lab

La entrada dinámica labs/fart-lab usa FartLabSession/FartAbility en simulation, configuración validada en shared y render en rendering/fart. Reutiliza CharacterSimulation, input y la interpolación existente sin cambiar sus reglas. La vista de personaje admite una deformación visual opcional; sin ella conserva el comportamiento previo. FollowCamera recibe un guard opcional para evitar competir con OrbitControls.

FartVFX no conoce Rapier ni FartAbility: consume sockets y disparos, mantiene un pool global de 2.048 billboards más ondas/líneas reutilizables y deja las estelas en espacio de mundo. BodyAnimation integra un resorte acotado; AirDistortion añade un render target y pase opcional. UI React configura/reproduce, sin escribir transforms físicos. Reset, respawn, visibilidad y teardown liberan o congelan cada sistema. El escenario de pruebas tiene 30 cuerpos dinámicos constantes y geometría fija compartida por descripción entre física/render. Ver FART_VFX_LAB.md.

## H4 — Arena y agarre

shared/arena define plataformas, rampas, peligros, spawns y grafo; ArenaPhysics y ArenaView construyen collider/render desde esos datos. TrainingOptions permite flat/vertical sin sustituir el laboratorio independiente. LocalGameSession coordina control, combate, peligros, world.step, agarres, KO y respawn. KoTracker recibe únicamente impactos efectivos de CombatSystem; la generación de vida y la ventana temporal limitan el crédito.

CharacterSimulation mantiene un soporte fijo/articulación esférica opcionales para el agarre, liberados al golpe/reset/respawn/dispose. Snapshot publica anchor/ready, sin contador visible. La subida usa impulsos separados; nunca transforma el cuerpo para locomoción. BotBrain consulta arenaSteer cuando hay navegación multinivel y emite el mismo PlayerInput que el humano. Los líquidos reciben obstáculos estáticos y FoodModel consulta alturas, sin cuerpos extra. La cámara comprueba terreno entre target y posición deseada. Ver H4_VALIDATION.md.

La revisión posterior separa ChaseRig (posición/heading visuales sin DOM) de los listeners de FollowCamera. Scene entrega intención de movimiento y estado de apoyo/agarre, sin derivar yaw de la rotación física. ObstacleFader suaviza opacidad de materiales interpuestos y restaura sus valores originales al liberar la vista/disponerla. PlayerInput admite una referencia de movimiento estable por combinación de teclas para romper la realimentación entre strafe y cámara automática. Fart VFX Lab conserva su modo orbital y usa ChaseRig en Gameplay. Los tests de camera se incluyen explícitamente en Vitest.

Revisión de controles: ChaseRig conserva yaw, sin seguimiento automático de movimiento ni temporizador de retorno tras mirada manual. C captura una orientación destino y la alcanza suavemente; mover o apuntar después no modifica ese destino durante el recentrado. FollowCamera orbita con derecho; OrbitControls del laboratorio también usa derecho y deshabilita izquierdo. PlayerInput ya no genera habilidades desde botones del ratón; asigna Q/E/R/Shift y ambos clientes leen movimiento relativo a la cámara actual. Se conserva la opción de marco estable como API, pero no se usa en estos modos manuales.

El ajuste siguiente separa selección y ejecución: PlayerInput mantiene una habilidad equipada local (inicialmente null); Q/E/R o los botones del HUD la seleccionan. PointerDown izquierdo sobre canvas genera una pulsación de vómito/trampa o mantiene peeHeld hasta soltar. Shift sigue siendo inmediato. La selección no se replica ni modifica CombatSystem: cooldown, preparación y efectos siguen bajo la misma autoridad física. La UI lee la selección mediante LabController; sus botones de habilidades eligen sin disparar salvo peo. Derecha cancela fuego mantenido para orbitar sin disparos accidentales.

La arena ampliada usa ARENA_EXTENT/HOLES/FLOORS en shared. Tramos rectangulares derivados de los límites de los huecos sustituyen el suelo continuo; createLabWorld conserva su suelo por defecto y solo la sesión vertical lo omite. ArenaPhysics y ArenaView consumen los mismos tramos. arenaHeight/arenaBaseSafe/arenaWalkable resuelven soportes y márgenes; LiquidCollision acepta una consulta de soporte para omitir el plano analítico dentro de los huecos. FoodModel reutiliza arenaHeight.

El grafo de suelo conecta puntos mediante segmentos muestreados transitables; conserva conexiones de salto/agarre entre plataformas. BotBrain emite jumpPressed en accesos ascendentes y utiliza el mismo agarre físico que el humano. La evasión vertical comprueba direcciones de salida en vez de asumir que ir al centro es seguro. El agarre reconoce caras interiores de los huecos y orienta la subida hacia suelo sólido.

La ocultación de UI es estado local de App: una clase de presentación oculta los overlays y conserva CombatHud y el control de restauración. No se desmonta la sesión ni se altera la entrada de habilidades. Un listener H con limpieza al desmontar respeta isEditing, modificadores y menú. En menú se suspende la clase de ocultación para mantener accesible la navegación.

### Peso gravitatorio

El controlador conserva fuerzas e impulsos. Equilibrio del torso escala fuerza/límite por gravedad/9,81 y damping por su raíz. Subida y trampolín derivan velocidad de gravedad para preservar altura; efectos visuales siguen independientes.

### Tolerancia del salto y respuesta

CharacterSimulation mantiene dos temporizadores de simulación: apoyo reciente y pulsación pendiente. Solo el control habilitado refresca apoyo o guarda una pulsación; salto, impacto y reset consumen o limpian la memoria. La entrada continúa siendo jumpPressed por evento, no tecla mantenida. Humanos y bots comparten esta regla. La inversión de movimiento aumenta el límite de fuerza únicamente en apoyo y sin gracia de impacto; no asigna velocidad ni posición.

### Mojón aéreo

El PlayerInput existente trapPressed solicita la variante según apoyo: trampa en suelo, golpe de cabeza en aire. CombatSystem mantiene airPoopUsed, cooldown y validación de estado. head-poop.ts calcula posiciones de cabeza desde la rotación física y selecciona un objetivo visible bajo el atacante; no consulta UI ni render. CharacterSimulation.rebound aplica un impulso vertical acotado y activa gravedad de salto, sin modificar posición ni velocidad directamente. CombatSystem aplica derribo, stun, interrupción y crédito de KO con las mismas reglas para bots y humano.

CombatEvent head-poop lleva targetId opcional: con objetivo se muestra un mojón adherido 2,5 s; sin él, caída cosmética breve sin daño. HeadPoopView comparte geometrías/material, limita la vista a 64 eventos y libera referencias al reset/dispose. clearActor elimina eventos tanto de atacante como de víctima para no trasladar marcas a una nueva vida.

La activación aérea de caca usa HEAD_POOP_MIN_FALL_SPEED compartido (0,1 m/s) en CombatSystem, BotBrain y HUD. La autoridad comprueba descenso antes de consumir cooldown, tentativa o emitir efecto; no guarda solicitudes tempranas.

### Revisión: selección armada y dirección del rebote

PlayerInput.abilities.headPoopArmed es una señal opcional validada, emitida continuamente por R seleccionada. CombatSystem intenta detectar cabeza solo durante descenso y consume cooldown/intento únicamente si headPoop devuelve acierto. trapPressed solo planta en suelo. BotBrain emite la misma señal; cambiar selección la desactiva en el siguiente input.

CharacterSimulation.rebound activa rebounding, publicado en snapshot. La locomoción usa reboundAirControl solo durante ese vuelo y con intención de movimiento; sigue limitada por aceleración y conserva prioridad de impactos. El estado se limpia en suelo/impacto/agarre/reset. Configuración aditiva en presets y debug; el salto ordinario conserva airControl.

### Peo visual en la arena

ArenaFartView conecta eventos dash confirmados de CombatSnapshot con FartVFX y FartBodyAnimation del laboratorio independiente. Scene lo actualiza con effectsDelta y cámara, antes de aplicar poses a los personajes. El adaptador deduplica eventos, usa sockets posteriores de cada actor y limpia emisores al respawn, cambio de participantes o retroceso del tick. Se mantienen pools/materiales/geometrías del módulo compartido; la física del dash no depende del efecto. CombatView conserva solo anillos de trampa para evitar duplicar la onda del gas.

### Correcciones derivadas del match H4

CombatSystem.control(id,input) publica aiming a partir de canalización/preparación o solicitud válida de ataque. CharacterSimulation usa movimiento como heading fuera de ese estado; un cursor persistente no fuerza backpedal. LocalGameSession pasa la configuración efectiva de combate a BotBrain. Navegación y evitación ajustan movimiento antes de decidir habilidades; un waypoint no retorna prematuramente.

La recuperación separa temporizadores de apoyo y gracia, torque asistido y una fuerza estática acotada de despeje lateral. applyPropulsion conserva estado de salto/rebote del propio dash; applyImpact enemigo continúa invalidándolo. Acciones explícitas se resuelven antes que R automática.

Scene conserva referencia de caída y detecta generación para interpolar hacia el pad sin reset de yaw. ChaseMotion.relocating reduce la ganancia de seguimiento durante la transición. CombatHud prioriza incapacidad/agarre sobre selección; App pasa respawning real en vez de mezclarlo con otros estados.

headPoopContact es una consulta geométrica compartida por selección autoritativa y previsualización. Scene comprueba además obstáculos visuales para el anillo; combate conserva su propia oclusión física. Geometría/material del anillo se reutilizan y se liberan con la escena.

### Centro abierto

ARENA_BOXES queda vacío; render, colisión y alturas consumen la misma definición. Se retiran nodos/enlaces superiores y las caras de agarre de alturas eliminadas. La barra conserva contacto cinemático a nivel de suelo y su pivote visual deriva de ARENA_BAR.y. Las regresiones de bordes se trasladan a la cara exterior real; el espacio central se comprueba con raycasts y locomoción.

### Lanzador portable

Scripts/playtest compila un host C#/.NET Framework AnyCPU con interfaz WinForms. No contiene reglas de simulacion; sirve la misma build en loopback y abre navegador predeterminado. Cerrar la ventana termina el listener. El verificador extrae el ZIP con espacios y usa modo headless del mismo ejecutable para comprobar HTTP, assets, limites de carpeta y render.
