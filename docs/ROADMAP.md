# Roadmap — H5 P2P parcial, pendiente de revisión humana

Cada hito se cierra con CI verde o limitaciones explícitas, pruebas reales y revisión humana. No adelantar fases. Tags sugeridos, solo tras aceptación.

| Hito | Versión | Resultado           | Criterio de aceptación                                                                                                                                    |
| ---- | ------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H0   | v0.0.1  | Fundamentos         | Instalar, ejecutar escena con cuerpo que cae y colisiona, simular en Node, build y tests; CI configurada.                                                 |
| H1   | v0.1.0  | Physics Lab         | Personaje dinámico, cámara, salto, fuerzas externas, derribo y recuperación; panel; comparar ragdoll pasivo/activo experimental y documentar estabilidad. |
| H2   | v0.2.0  | Bots locales        | Menú 0–3 bots sin backend, movimiento y persecución, borde y respawn; prueba de 3 minutos con 1 humano + 3 bots sin fallos bloqueantes.                   |
| H3   | v0.3.0  | Combate             | Cuatro habilidades, bots las usan, interacciones y cooldown comprobados, sin stun infinito.                                                               |
| H4   | v0.4.0  | Arena vertical      | Tres alturas, tres trampas, navegación bot, KOs por caída y atribución indirecta; sin spawns en peligro.                                                  |
| H5   | v0.5.0  | Online              | Dos y cuatro clientes, autoridad del servidor, salas privadas, relleno bots, snapshots y pruebas de latencia; documentar correcciones.                    |
| H6   | v0.6.0  | MVP jugable         | Free for All 180 s, HUD, puntos, respawn, resultado, partida reiniciable local/online; build de prueba y playtest humano.                                 |
| H7   | v0.7.0  | Arte y optimización | Integrar assets originales GLB, efectos y sonido, perfil de rendimiento, revisar licencias.                                                               |

## Gates transversales

- En H0, smoke test de Rapier en Node y navegador.
- En H1, medir sensibilidad de inputs y estabilidad de articulaciones; fallback híbrido permitido.
- En H2–H4, prueba local automatizada de simulación y prueba manual con bots; registrar resultados por separado.
- En H3, probar wall occlusion, interrupción, límite de dash aéreo, expiración de trampa.
- En H4, probar caída entre pisos vs KO y crédito de eliminación.
- En H5, servidor rechaza inputs inválidos; test dos sesiones y desconexión; si ragdoll autoritativo no escala, documentar y simplificar sin abandonar sensación física.
- En H6, probar ciclo menú → partida → resultado → revancha, sin fugas evidentes.

## Registro de avance

- [x] H0 Fundamentos
- [x] H1 Physics Lab
- [ ] H2 Bots
- [ ] H3 Combate
- [ ] H4 Arena
- [ ] H5 Multiplayer
- [ ] H6 Deathmatch
- [ ] H7 Arte

No marcar completo sin evidencia y autorización. Actualizar este archivo tras cada sesión, incluyendo pendientes y resultados de prueba.

## H0 — implementación local (2026-12-28)

Estado: **aceptado por el usuario tras revisión visual** (2026-12-28: «ok se ve bn»). Rama `feat/h0-foundation`. No se ha realizado commit, push, merge ni despliegue.

- Monorepo npm workspaces, TypeScript strict, Three.js/WebGL2, React UI y Rapier 0.21.0 compat.
- Simulación aislada, snapshots por copia, liberación explícita de WASM/WebGL, fixed timestep de 1/60 s con máximo 8 pasos por frame y delta máximo 0,25 s.
- Cliente con iluminación, cámara, plataforma y cubo dinámico; pausa y reinicio de caída. Servidor reservado sin red.
- `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run test:e2e`: verificación local de esta entrega. Cinco tests unitarios y un smoke de Chromium.
- Rapier WASM ejecutado en Node 26.3.1 y Node 24.24.0 LTS; Chromium ejecuta la build de producción y comprueba caída, contacto, pausa, reinicio y ausencia de excepciones.
- Se revisó la captura de la escena en 1440 × 900. El test no mide FPS ni valida sensación de control; no existe aún un personaje controlable.
- Primer test detectó penetración transitoria hasta Y≈0,397 m. Soft CCD predictivo de 0,5 m corrige el caso inicial (mínimo observado Y≈0,4999 m). La prueba exige Y>0,45 m en todo el recorrido y reposo final a Y≈0,5 m.
- Se corrigió un delta de RAF negativo tras inicializar/reiniciar dentro de un frame. El acumulador continúa rechazando deltas inválidos.
- Build correcta con advertencia de chunk grande por WASM embebido (≈5,1 MB; ≈1,87 MB gzip). CI configurada, ejecución remota pendiente de autorización para publicar.

H0 aceptado tras revisión visual del usuario y las verificaciones locales registradas. No se afirma revisión humana del diff ni medición de rendimiento. Siguiente hito: H1 Physics Lab, pendiente de autorización. No se ha empezado H1.

## H1 — implementación local (2026-12-28)

Estado: **implementado, pendiente de playtest y aceptación humana**. Autorizado mediante «dale inicia sig paso». Rama `feat/h1-physics-lab`, sin commits ni publicación; H2 no iniciado.

- Cápsula dinámica de 1,4 m, locomoción por fuerza acotada, salto con contacto y secuencia única, equilibrio por torque, inercia, impacto y recuperación.
- Cuatro extremidades dinámicas con bisagras limitadas; modos híbrido (por defecto), pasivo y activo experimental. Sin sustituir ni duplicar el collider de torso durante transiciones.
- Cámara elevada orbital, WASD relativo a cámara, arrastre/rueda, liberación de teclas por pérdida de foco y bloqueo de inputs de juego mientras se escribe.
- Panel F2: parámetros con unidades, estado, fuerzas, colliders, cuerpos/articulaciones, FPS/frame/step medidos, reinicio y presets JSON versión 1 validados y locales.
- Lint, tipos, 14 tests, build y dos pruebas Chromium: correctos con Node 24 LTS. La build conserva aviso de bundle grande por WASM.
- Mediciones, protocolo de comparación, límites y tareas de playtest registrados en [H1_VALIDATION.md](H1_VALIDATION.md). H0 conserva sus pruebas de regresión.

Criterios técnicos de H1 cubiertos por las verificaciones registradas. Pendiente: prueba humana de sensación y aceptación; sin garantías de 60 FPS ni validación de ragdoll completo.

## Revisión de H1 tras feedback (2026-12-28)

El usuario ya probó H1 y pidió corregir giros y reducir la flotación del salto. Se implementa giro físico coordinado de torso/extremidades por torque y salto más corto/rápido, con medidas anteriores y posteriores en H1_VALIDATION.md. Suite ampliada de 14 a 16 tests, incluidos giro por el ángulo corto y vuelo de impacto sin asistencia de salto. H1 continúa pendiente de aceptación de esta revisión; H2 no iniciado.

## H1 — revisión de tirones al avanzar (2026-12-28)

- Presentación interpolada entre ticks para torso/extremidades y posición compartida con la cámara, manteniendo física a 60 Hz.
- Sin cambios de balance físico, salto ni impactos. Historial sincronizado en reset/pausa/visibilidad/configuración.
- 18 tests en cuatro archivos, incluyendo render sintético a 144 Hz y rotaciones por arco corto. Resultados y límites en H1_VALIDATION.md.
- Pendiente comprobar nuevamente la suavidad visual con el usuario; H1 no aceptado todavía.

## Aceptación de H1 e inicio de H2 — 2026-12-28

El usuario acepta la mejora de movimiento, giros y salto: «se sienten mejor, vamos con lo siguiente». H1 queda aceptado y H2 autorizado. Rama feat/h2-local-bots. Las entradas previas documentan el estado histórico anterior a este visto bueno. No se autoriza H3 ni publicación.

## H2 — implementación local (2026-12-28)

Estado: **implementado, pendiente de playtest y aceptación humana**. Rama feat/h2-local-bots, sin commits ni publicación.

- Menú 0–3 bots, configuración local, render de participantes por color y Escape para volver al menú.
- LocalGameSession con un único mundo compartido; mismo controlador y PlayerInput para humanos/bots, colisiones entre participantes y exclusión de autocolisión.
- IA de persecución/rodeo, separación, evasión de bordes por predicción/raycast, recuperación y respawn. F2 muestra estados y targets.
- Kill plane −8 m, respawn 3 s, puntos libres y generaciones de vida para reiniciar interpolación visual.
- Lint, tipos, 28 tests, build y cuatro pruebas Chromium. Sesión de 180 s simulados con cuatro participantes completada, 20 cuerpos/16 articulaciones constantes, valores finitos y error máximo de anclaje 0,10983 m.
- Evidencia, configuración, límites y protocolo humano en [H2_VALIDATION.md](H2_VALIDATION.md). La prueba automatizada no sustituye tres minutos de playtest humano, todavía pendientes.

No se implementaron habilidades ni online. H3 no iniciado; requiere aceptación de H2 y autorización posterior.

## H3 — combate implementado (2026-12-28)

El usuario autoriza H3 mediante «dale con eso». Se ejecuta sobre la base H2 entregada; no se atribuye un playtest humano de H2 no registrado. Rama feat/h3-combat, sin commits ni publicación.

- Cuatro habilidades configurables con cooldowns, canal/preparación, stun/interrupción, inmunidad breve, trampa de un uso y peo físico con carga aérea.
- Humano y bots usan PlayerInput y CombatSystem compartido. Cada bot activó las cuatro habilidades durante el protocolo de 180 s simulados.
- HUD y señales visuales, controles de ratón/teclado, parámetros de combate en F2 y limpieza completa al reset/respawn. Spawn descarta trampas cercanas.
- Lint, tipos, 36 tests y build correctos; cinco pruebas Chromium. Oclusión por pared, cono, anti-stunlock, expiración/límite de trampas y dash aéreo/CCD probados con Rapier.
- Dash ajustado mediante medición: máximo 4,042 m en suelo libre al partir quieto. Config inicial de impulso reducido de 10 a 8 m/s para aproximarse a 4 m.
- Evidencia y límites en [H3_VALIDATION.md](H3_VALIDATION.md). Estado: implementado, pendiente de playtest y aceptación humana. H4 no iniciado.

## H3 — líquido visual con caída (2026-12-28)

A petición del usuario se sustituye el chorro recto por líquido balístico visual: superficie continua cerca de la salida, fragmentación, gotas con gravedad/inercia y salpicaduras. Pool global de 1.536 partículas y render por instancias, sin cuerpos adicionales ni cambios de combate. Pausa y reset/respawn gestionados explícitamente.

Rama fix/h3-liquid-stream. Lint, tipos, build, 41 tests y seis pruebas Chromium correctos; caso visual repetido tras afinar transparencia/grosor. Capturas y límites en H3_VALIDATION.md. Pendiente visto bueno visual del usuario. H4 no iniciado.

## H3 — vómito viscoso (2026-12-28)

El usuario aprueba el orine y solicita mejorar el vómito. Rama fix/h3-vomit-effects: ráfaga balística con grumos, hilos, salpicaduras y manchas temporales, con pools limitados. Reglas de combate conservadas. Evidencia en H3_VALIDATION.md; pendiente revisión visual del vómito. H4 no iniciado.

Revisión posterior: el usuario pide sección tubular y comida que rebote y permanezca unos segundos. Se añade dispersión circular, conexiones más gruesas y 192 trozos cosméticos como máximo, con rebote, reposo y desaparición a los 4,5 s. Continúa H3; pendiente aprobación de esta revisión.

## H3 — Fart VFX Lab independiente (2026-12-28)

El usuario autoriza expresamente el laboratorio de propulsión gaseosa, incluyendo su escenario de plataformas/objetos. Rama feat/h3-fart-vfx-lab. Entrada ?lab=fart con FartVFX independiente de FartAbility, cuatro emisores, gas procedural, ondas, líneas, distorsión opcional y deformación visual amortiguada. Panel completo y presets JSON; mundo Rapier con dummies, diez cajas y tres alturas. El entrenamiento/vómito se conservan. Documentación y validación en [FART_VFX_LAB.md](FART_VFX_LAB.md). Pendiente aceptación visual; H4 y online no iniciados.

## H4 — Arena vertical y bordes (2026-12-28)

Autorizado por «dale» después de proponer H4. Rama feat/h4-vertical-arena. Tres niveles, rampas, barra, trampolín e hielo; geometría/spawns por datos, navegación multinivel, KO por kill plane con atribución y respawn seguro. Se añade la mecánica solicitada de colgarse: tres segundos antes de permitir subir con Espacio, sin cuenta atrás, vulnerable a meao/vómito/trampa de caca. Entrenamiento plano y Fart VFX Lab conservados. Diez pruebas Chromium y protocolo de 180 s simulados correctos; evidencia y límites en [H4_VALIDATION.md](H4_VALIDATION.md). H4 implementado, pendiente de playtest/aceptación humana. H5 no iniciado.

Revisión autorizada: cámara detrás por intención, mirada manual/recentrado C, altura suave y transparencia ante oclusión; carrera más ágil (6,5 m/s, 30 m/s²). Rama fix/h4-follow-camera-speed. Mantiene agarre, combate y escenarios; mediciones y nuevas regresiones en H4_VALIDATION.md. Pendiente revisión humana; no se avanza a H5.

Revisión posterior autorizada: cámara orbital manual con botón derecho, sin giro al retroceder ni retorno automático. Habilidades Q/E/R/Shift, WASD conservado, izquierdo del escenario sin habilidades y reinicio por botón. Física/velocidad conservadas; pendiente revisión humana.

Ajuste final solicitado durante la implementación: Q/E/R seleccionan, clic izquierdo ejecuta y Shift mantiene peo directo. Selección destacada en HUD, sin consumo de habilidad al elegir; botón derecho permanece para cámara. Esta asignación sustituye la transitoria anterior.

Revisión de escenario solicitada: base de 32 × 32 m, cuatro agujeros interiores reales y eliminación de rampas/descansos. Plataformas elevadas conservadas con acceso por salto/agarre; rutas y respawns adaptados al suelo sólido. Rama fix/h4-larger-arena-holes. 75 tests, protocolo de 180 s simulados y caso Chromium de caída/respawn por hueco; evidencia en H4_VALIDATION.md. Pendiente revisión humana, sin H5.

Revisión de presentación: H/botón para ocultar overlays conservando habilidades funcionales, control de restauración y menú accesible. Rama fix/h4-hide-interface. Sin cambios de simulación; pendiente revisión humana.

## H4: revisión de peso

Rama fix/h4-grounded-weight. Caída más firme, menor corrección aérea y aceleración más gradual; velocidad de carrera conservada. Equilibrio, subida y trampolín ajustados para preservar recuperación y acceso; bots saltan más cerca del borde. Lint, tipos, 76 tests, build y 13 casos Chromium correctos. Evidencia en H4_VALIDATION.md. H4 pendiente de aceptación humana; H5 no iniciado.

## H4: controles más claros

Rama fix/h4-responsive-controls. Autorizados movimiento y salto: respuesta 9 s⁻¹, frenado de inversión ×1,25, margen tras borde 0,10 s y memoria previa al aterrizaje 0,12 s. Fuerzas físicas, peso, velocidad y reglas de agarre conservados. Nuevos parámetros en F2 y presets compatibles. Evidencia en H4_VALIDATION.md; pendiente playtest humano. Sin avance a H5.

## H4: alcance del meao

Rama fix/h4-pee-range. Alcance 6 m, antes 4 m; render balístico consume la misma configuración. Regresiones de distancia efectiva, límite y recorrido visual. H4 pendiente de playtest humano; H5 no iniciado.

## H4: mojón aéreo con rebote

Rama feat/h4-head-poop (incluye el ajuste pendiente de rango del meao a 6 m). Autorizado golpe de caca desde encima, derribo y segundo salto físico al acertar; funciona contra agarres y registra atacante. R + clic, variante contextual de trampa con cooldown compartido y límite por vuelo. Render adherido, controles y parámetros actualizados. Evidencia en H4_VALIDATION.md. Pendiente aceptación humana; sin avanzar a H5.

Revisión de balance autorizada: fix/h4-descending-head-poop. La caca aérea solo se activa descendiendo; clic temprano no consume ni se guarda. HUD y bots adaptados. H4 pendiente de playtest humano; sin H5.

Revisión autorizada fix/h4-armed-head-bounce: R seleccionada arma golpe automático al caer sobre cabeza, sin clic. Solo consume al acertar y la ventana vertical se acorta a 0,6 m. Rebote dirigible con WASD mediante fuerzas, sin aumentar control del salto normal. Trampa terrestre y cooldown compartido conservados. Pendiente playtest humano, sin H5.

Reparación autorizada fix/h4-arena-fart-vfx: conectar gas/onda/estela/líneas y deformación del laboratorio al evento dash de arena para humano/bots. Sin cambios de combate ni R armada. Regresiones de cuatro emisores, pausa, respawn, reset y recursos. H4 pendiente de playtest humano; sin H5.

Análisis autorizado: sesión automatizada de 180,75 s contra tres bots, grabada y contrastada con dos revisiones de código. Informe en H4_PLAYTEST_3MIN.md. Prioridades propuestas: estados/respawn, recuperación/márgenes, navegación con combate y prueba humana de R. Sin cambios de gameplay ni aceptación de H4.

## H4: correcciones del informe y giro al retroceder

Rama fix/h4-playtest-controls. Implementadas orientación por movimiento fuera de ataque, estados y agarre en HUD reducido, cámara de respawn sin reset de órbita, recuperación asistida, corredores laterales de 2 m e IA que combate durante navegación con rangos vigentes. Señal de cabeza válida para R y peo propio compatible con el rebote.

El usuario pide no repetir pruebas hasta solicitarlo. Entrega limitada a revisión estática, formato, tipos y build; suites y partida pendientes. H4 y balance permanecen pendientes de validación, sin H5.

## H4: centro abierto y segunda partida grabada

Rama fix/h4-open-center-match. Retirados bloques centrales, colliders, agarres y rutas elevadas; barra/pivote/spawns a suelo. Usuario autoriza nueva partida tras la pausa previa: 180,85 s en Chromium contra tres bots, grabada sin errores de ejecución. Resultado humano asistido 2 KOs/8 caídas; informe H4_PLAYTEST_OPEN_CENTER_3MIN.md.

98 tests correctos; navegador cubierto con 13 casos de primera pasada y dos casos corregidos/repetidos (formulario debug y ruta de caída interior), ambos correctos. Ver H4_VALIDATION.md. Quedan para valorar rumbo del dash, táctica bot de R y playtest humano. H4 pendiente de aceptación; sin H5.

## H4: paquete Windows para amigos

ZIP portable con Jugar.exe y juego compilado, sin Node.js ni publicacion externa. Compilacion y comprobacion del ZIP extraido correctas. Ver WINDOWS_PLAYTEST.md. H4 sigue pendiente de feedback humano; sin H5.

## H4: animación y arreglos tras segundo match

Checkpoint local 57fc775 / checkpoint/h4-before-animation. En feat/h4-animation-feel se corrige dash por intención y coherencia de rumbo bot, protección frente a trampas encadenadas, aproximación táctica de R y visibilidad de gas. Primera capa procedural de caminar, salto, caída/aterrizaje, recuperación y ataques implementada sin tocar colliders.

No se genera otro ZIP hasta que el usuario lo solicite. No se repite match de tres minutos en esta tarea; regresiones de simulación y navegador, evidencia en H4_VALIDATION.md. H4 pendiente de playtest/aceptación; sin H5.

Ajuste autorizado fix/h4-pee-push: presión del meao duplicada a 24 m/s² de referencia. Prueba comparativa a 0,5 s: desplazamiento 0,446 a 1,009 m y velocidad 1,149 a 2,607 m/s sobre objetivo quieto. Pendiente revisión humana de balance, sin nueva partida ni ZIP.

## H4: gestos secundarios y apoyo de manos

Rama feat/h4-expressive-gestures. Tarea autorizada: frenada/giro, equilibrio visual junto a bordes, reacción direccional a golpes, esfuerzo de agarre/subida, rebote expresivo, gestos faciales de ataques, KO y respawn. Implementados como presentación interrumpible, independiente de colliders, controles y reglas.

Corregido el apoyo de manos: separación de 0,40 m sobre la tangente del borde según facing de agarre; palmas fijas y brazos orientados desde hombros al apoyo. H4 pendiente de revisión humana. Sin H5, nuevo ZIP ni partida de tres minutos.

## H4: prueba grabada con doce bots

Autorizada una sesión grabada con doce bots y humano asistido, reducida a dos minutos por el usuario. Implementado modo local explícito de carga con grupos de colisión y puntos separados; menú normal conserva 0–3 bots. Una ejecución de 121,20 s simulados / ~121,14 s de reloj, trece personajes, sin errores de ejecución. Video y hallazgos en H4_PLAYTEST_12BOTS_2MIN.md: cámara de respawn, pico aislado de articulación al colgar, presión de grupo e identificación. No se aplican correcciones adicionales ni se repite sin solicitud. Sin ZIP, push ni H5; H4 pendiente de aceptación humana.

## H4: doce bots permanentes, placas y hélice reforzada

Rama feat/h4-twelve-bots-arena-traps. Doce bots por defecto también en distribución; cuatro placas direccionales sobre rutas cercanas a huecos; hélice de 6 m más rápida con derribo por impulso tangencial y cooldown. Apariciones ajustadas fuera de peligros y consulta compartida para bots/respawn. El usuario autoriza ZIP actualizado. H4 pendiente de revisión humana; no se repite match grabado ni se avanza a H5.

## Partida local por rondas: autorización del usuario

Implementados lobby con bots/rondas/duración, reloj por tick, marcador Tab, resumen entre rondas, clasificación acumulada, resultado final con podio animado y revancha. Doce bots por defecto; tres rondas de dos minutos editables. Interfaz auxiliar oculta por defecto y revelable con H. Respawn de dos segundos con cámara de arena; agarre con captura cinemática gradual. Alcance local solicitado, sin networking ni aceptación automática de H4/H6. Evidencia y límites en LOCAL_MATCH_VALIDATION.md. ZIP anterior conservado; no se repite partida grabada.

## H5: primera sala P2P con anfitrión autoritativo

El usuario autoriza la propuesta P2P mediante «ok dale» y pide continuar. Implementada primera etapa: dos humanos reales por sala, código privado, anfitrión que simula a 60 Hz, snapshots a 20 Hz y hasta dos bots de relleno. Doce bots se conservan en modo local. WebRTC DataChannels y señalización WebSocket mínima sustituyen el transporte/autoridad Colyseus previstos, por elección explícita del usuario.

Lobby/configuración, pausa del anfitrión, rondas, resultado, revancha y salida sincronizados. El invitado controla player-1; entradas y eventos discretos validados, secuenciados y asociados a la generación de partida. Si sale el anfitrión o invitado, vuelve al lobby; sin migración de host ni reconexión de sesión. STUN por defecto y TURN configurable en servidor, sin despliegue público ni garantías aún entre redes distintas. Ver P2P_VALIDATION.md para evidencia, ejecución y pendientes. H5 parcial, sin aceptación automática, nuevo ZIP o push.

## Primera revisión de cámara libre

Rama feat/h4-free-mouse-camera. Usuario autoriza primero mouse libre sin botón, WASD relativo y rueda 5–8 m con transición suave. Implementados Pointer Lock, clic de captura sin ataque, Escape/liberación, H para auxiliares y mira central para apuntado. Laboratorio conserva cámara previa. Sin cambios a dash, vómito cargado, caca aérea, red o modo nuevo. Pendiente revisión humana de comodidad; ver FREE_CAMERA_VALIDATION.md.

Corrección tras prueba humana de cámara: captura automática al iniciar y fallback funcional si el navegador la rechaza, sin condicionar los disparos exclusivamente a Pointer Lock. Pruebas dirigidas de entrada normal y permiso rechazado; interfaz indica modo alternativo. Sin cambios de combate, red o empaquetado. Ver FREE_CAMERA_VALIDATION.md.

Revisión autorizada de foco: mouse capturado durante juego, liberación al cambiar ventana/Alt+Tab y recaptura segura por clic al volver, sin abrir lobby por blur. Escape y acceso a UI conservados. Ver FREE_CAMERA_VALIDATION.md; sin cambios de combate ni ZIP.

### Revision de empuje y carga (pendiente de balance humano)

- Meao: 24 a 42 m/s2 equivalentes a 60 kg (+75%); conserva alcance 6 m y cooldown 2 s.
- Vomito: E selecciona, mantener clic carga en 1.2 s, soltar dispara tras 0.25 s. Alcance 3 a 6 m e impulso 200 a 500 N s; movilidad 35%, cooldown 4 s desde liberacion. Barra visible bajo el estado de habilidades. Bots conservan disparo rapido. VFX recibe alcance confirmado.
- Mierda: derribo con impulso horizontal 160 N s en direccion del movimiento o hacia delante estando quieto; elimina impulso vertical de 40 N s.
- Validacion: 126 tests, lint, typecheck, build y prueba dirigida Chromium de carga/liberacion correctos. Sin nueva partida humana ni pruebas de red. Bundle grande preexistente.

## El Botin - L0 y L1, revision geometrica pendiente

Segunda arena autorizada expresamente por el usuario, preservando Arena abierta. L0 audita el codigo real; L1 entrega greybox local siguiendo referencia isometrica aprobada, con cuatro sectores de caida y repisas/rampas de retorno. Seleccion en lobby, 3 bots y 90 s por defecto solo para este mapa, F6 inspeccion. Sin mercancías ni peligros dinamicos. H5 multiplayer permanece en pausa; L2 no autorizado hasta validar geometria, colisiones y circulacion. Ver [auditoria](loot/AUDIT.md), [layout](loot/ARENA_LAYOUT.md), [plan](loot/IMPLEMENTATION_PLAN.md) y [pruebas](loot/TEST_PLAN.md). No marca hito aceptado.

### Ajuste autorizado tras greybox: giro al disparar

Solo al disparar chorro o preparar/cargar vomito se orienta rapidamente hacia reticula. Seleccionar Q/E no cambia orientacion de locomocion. aimTurnSpeed=2 configurable 1-3. Mantener revision geometrica y L2 pendientes.

## El Botin L2 - mercancia basica autorizada

Una caca normal por ronda, recogida F con linea de vision, transporte sin penalizaciones, perdida fisica al derribo/colgado/KO, proteccion anterior 0.5 s y recuperacion si inaccesible. Una entidad/cuerpo reutilizable, estado en simulacion y pose visual independiente. F2 permite ajustar configuracion/autoPickup. Bots recogen oportunistamente con mismo PlayerInput, sin estrategia de entregas. No implementar L3-L6 ni obstaculos dinamicos; detenerse para probar transporte.

### Playtest solicitado de 180 s con fiscalizador

Usuario autoriza una partida de 3 minutos con bots y agente observador independiente, y pide 3-2-1-YA al comenzar. Se agrega countdown local en El Botin sin consumir reloj de ronda ni adelantar L3. Registro, video y conclusiones en docs/loot/PLAYTEST_3MIN.md. No repetir automaticamente otra partida completa.

### Correccion autorizada tras playtest: rampas, objetivos y desvios

Usuario autoriza corregir derribo automatico en rampas para humanos/bots, mantener caca peligrosa, mejorar objetivos de mercancia y rutas alternativas, y recordar HUD oculto siempre al inicio. Se incorpora equilibrio de apoyo por torque, SeekLoot/CarryLoot/ChaseCarrier y memoria de conexion obstruida. Entregas/robo/doradas siguen pendientes; no implica completar L7 ni autoriza otra partida larga. Ver loot/RAMP_AI_FIX_VALIDATION.md.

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

## El Botín — entrega normal

Los inodoros norte y sur aceptan automáticamente la mercancía normal. La simulación autoritativa suma cinco puntos por entrega y repone la pieza. La prueba humana de la actualización queda pendiente.

## UI V3 - integracion autorizada (2026-12-30)

Retomada desde fc4d61d sincronizado con Git; entregas normales y puntuacion conservadas. Portada y asistente de cinco pasos V3 conectados a configuracion real y salas P2P de hasta diez humanos. Configuracion solo host, bots sustituidos/restaurados por slot y entrada solo en lobby. Hasta trece participantes totales. UI V3 pasa a ser predeterminada. HUD/Tab/podio y H oculto por defecto conservados; sin cambios de fisica/combate ni mercancias.

Previsualizaciones usan geometria real del juego. Audio no implementado aparece inactivo; reducir animaciones si persiste. Laboratorio Fart y diagnosticos conservados. Fuentes/paleta/arte del usuario; CSS solo .v3-menu. Referencias originales intactas. Ver docs/UI_V3_VALIDATION.md y plan actualizado. Pendiente revision humana; no ZIP, despliegue ni push nuevos.

## Swarm test UI V3 (2026-12-30)

Auditoria solicitada con tres agentes y reproduccion central en 92f7fec: 7/7 pruebas habituales de navegador correctas y siete defectos de borde confirmados (negociacion/heartbeat/expiracion P2P, roster tras preset, reeleccion de modo, teclado y resumen invalido). Ver docs/SWARM_UI_V3_REVIEW.md. Solo auditoria, sin correcciones de producto, ZIP, push ni aceptacion de hito.

### Correcciones autorizadas tras swarm

S1–S7 implementados y cubiertos por regresiones: aislamiento por peer, heartbeat, caducidad, roster al aplicar presets y estados de menú. 187 tests unitarios y 15 pruebas Chromium aprobados. Ver SWARM_FIX_VALIDATION.md. No se marca el hito aceptado; no se ejecutó otra partida larga ni se empaquetó/publicó.

### Respawn seguro — ajuste autorizado

Respawn con margen 1,75 m de suelo y exclusión horizontal de cacas-trampa, sin forzar aparición si todos los puntos están bloqueados. Dos regresiones nuevas verifican original/El Botín. La hélice de El Botín sigue siendo marcador estático; la original conserva giro y golpes. No se inicia otra mecánica ni se marca hito aceptado.

Verificación final del ajuste: lint, typecheck y build aprobados; cinco pruebas Chromium de arena/respawn/greybox aprobadas y once regresiones unitarias focalizadas aprobadas después del último cambio. Build conserva advertencia de tamaño de bundle. No equivale a playtest humano.

### Hélice El Botín — implementación autorizada

Activada en su ubicación existente: tres aspas, collider cinemático, impulso/derribo limitado, cooldown y salto por encima. Navegación y respawn reconocen el peligro. 191 tests unitarios aprobados; lint/typecheck/build aprobados. Revisar sensación humana antes de aceptar; no se implementan otros obstáculos ni mecánicas.

Verificación de navegador: 2/2 aprobadas (greybox con vistas de inspección y diez clientes WebRTC en El Botín con inicio, rechazo de entrada tardía y reemplazo por bot). Regresión adicional de collider comprueba orientación cinemática contra el ángulo. Automatización local, no prueba humana ni Internet/NAT.

### Playtest grabado de hélice, rendimiento y P2P

Solicitud de 180 s con agentes observadores ejecutada: dos humanos automatizados + once bots, video guardado, cero errores/cierres RTC, 14 entregas y puntuación/desempate correctos. FPS 13,36 host / 14,83 guest en SwiftShader (CPU, no RTX); RTT local irregular bajo esa carga. Confirmada ruta bot que permite entrar al radio de la hélice y payload alto (5,68 Mbit/s por invitado). Ver loot/PLAYTEST_ROTOR_OBSERVED.md. Sin correcciones adicionales ni aceptación automática del hito.

## Mando — implementación inicial autorizada

Usuario prioriza mando antes de móvil. Entrada analógica, cámara, zoom acotado, habilidades, recoger, HUD/Tab y navegación de menú integrados con PlayerInput existente. Sin cambios de simulación/protocolo. Validación con mando virtual; hardware físico y tactilidad móvil pendientes. Ver GAMEPAD_VALIDATION.md. No implica aceptación de hito ni autoriza empaquetado.

## Audio inicial del cliente

Ocho muestras originales de Sound en apps/client/public/sound. Web Audio local para menú V3, sala, rondas, movimiento, habilidades, ambiente, hélice y entregas. Mezcla persistente en Opciones. Sin cambios de simulación. El dash usa aire y el vómito usa agua. Pendientes efectos corporales específicos y revisión humana de mezcla. Prueba breve en tests/e2e/audio.spec.ts.

## Audio de acción

Ocho muestras de Sound para salto, carga de vómito, dash, agarre, caída al vacío, trampa, golpe y aterrizaje. El tono de carga sigue la fracción local. El impacto de dash se estima por proximidad y cambio de velocidad porque el evento no enumera víctimas. Sin cambios de física ni red. Pendiente revisión de mezcla en partida.

## Respuesta de cámara

Mouse, stick derecho y recentrado más rápidos en partida. Pendiente probar la sensibilidad con mouse y mando físicos.

## Mando, audio y vista libre

Stick izquierdo y cruceta para elegir por posición, A para confirmar y B para volver. Izquierda y derecha ajustan los niveles. La música de menú y partida tiene volumen propio. Zoom de 3,5 a 11 m e inclinación de -0,12 a 1,35 rad.

## Mando y hélice de El Botín

El foco azul indica el control del mando. Los sticks y la cruceta navegan en cuatro direcciones con retorno en los bordes. A avanza o activa el control, y X vuelve atrás. El Botín usa las aspas cinemáticas de la hélice.

## Rendimiento con 12 bots

Ajuste local para el lag reportado con doce bots. Build de Windows lista para repetir la prueba con el mismo mapa y equipo del usuario.

## Rendimiento de los efectos

Perfil visual reducido para partidas grandes tras una comparación con efectos activos y suspendidos en Combate libre con 12 bots.

## Impactos visuales de los chorros

Se sustituyeron las colisiones individuales de los efectos liquidos por muestras compartidas. Una prueba de regresion comprueba que aumentar la densidad no aumenta el numero de consultas.

## Rendimiento de la IA en El Botín

Se perfiló El Botín con 12 bots y se optimizaron las consultas geométricas de navegación identificadas durante la prueba.

## H5 — Diagnóstico de conexión y señalización en Render

Google STUN confirmado como valor predeterminado. F2 expone estado ICE, RTT y fallos por par, incluso desde la sala. Blueprint gratuito de Render preparado. Queda pendiente desplegarlo en una cuenta de Render y probar desde redes de Internet distintas.

## H5 — Rendimiento del invitado

F2 mide los FPS de la ventana y la cadencia de recepción de estados en el invitado. Queda pendiente contrastar los valores en el PC que reportó tirones.

## Sonidos de ElevenLabs

- 101 archivos elegidos en ElevenLabs para menú, sala, cuenta atrás, habilidades, golpes, KO, trampas, resorte, placas, barra, hélice, botín y final de ronda o partida. Varias tomas alternan al azar sin repetir la anterior.
- Sonidos nuevos: pasos, habilidad lista, KO, aturdimiento, orina sobre un rival, mojón en la cabeza, resorte, placas, borde listo para subir, entrega de un rival, victoria y derrota.
- Ambiente propio para El Botín (alcantarilla) y para las demás arenas (viento).
- Música elegida por el usuario: una canción para el menú, la anterior en Entrenamiento, tres que se turnan en Combate libre y tres en El Botín.
- El salto sigue igual. Los archivos anteriores se conservan en apps/client/public/sound hasta elegir la versión definitiva. Sin cambios de simulación ni de red. Mezcla pendiente de revisión humana.

## Controles táctiles

Controles en pantalla, recarga visible en cada botón y menús para celular horizontal. Probados con multitáctil emulado; pendientes la prueba en un Android real, los FPS y la descarga inicial de sonidos (unos 19 MB) en la versión web.

## Empuje del peo

El empuje radial sube de 240 a 500 N·s a petición del usuario. Medido en simulación; pendiente probar el balance en partidas reales.

## Puntos y trampas de caca

Mojón en la cabeza con 1 punto, trampa que atrapa 2 s y punto de la caída para el dueño de la trampa. Probado con pruebas automáticas; balance pendiente de revisión humana.

## Agarrar y lanzar enemigos

Mecánica pedida por el usuario para el botón de recoger: 2 s de agarre y lanzamiento hacia donde se mira, en teclado, mando, celular y P2P. Pendientes el ajuste con prueba humana y decidir si los bots la usan.

## Personaje principal

Modelo 3D hecho por código a partir del dibujo que pasó Adrian (frente, lado y espalda), en apps/client/src/rendering/character. Una malla con huesos y una textura por color: una sola llamada de dibujo por jugador. Pendientes la revisión de Adrian y los FPS en un Android real.

El jugador local y el podio usan la versión detallada (unos 5.700 triángulos); los demás, una liviana (unos 2.900), para que trece personajes no bajen los FPS.

## Muñeco de nieve

Segundo personaje, a partir del dibujo de Adrian. Comparte huesos y animaciones con el gato; `character/snowman.ts` tiene su forma y `STYLE` en `character-view.ts` su postura. Unos 4.800 triángulos el detallado y 2.600 el liviano. Cada jugador elige el suyo en la pantalla de jugadores. Pendiente la revisión de Adrian.

## El vaivén

Cuarto mapa de El Botín, pedido por Adrian con un dibujo: entregas alternadas entre A y B, trampolines, ascensores, barra y lanzadores. Primer mapa con modelo de Blender. Probado con bots y pruebas automáticas; pendientes la prueba con personas, el ajuste de los 25 s y los FPS en un celular real. Los bots no usan trampolines ni ascensores a propósito.
