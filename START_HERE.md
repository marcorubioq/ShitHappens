# Inicio de proyecto

Estado: H0 y H1 aceptados. H4 y ciclo local implementados; H5 P2P de dos humanos autorizado e implementado parcialmente. Revisión humana y prueba entre redes pendientes.

Última revisión de H4: arena abierta de 32 × 32 m, sin cubos centrales ni rampas y con cuatro agujeros interiores reales. Cámara libre con mouse capturado y rueda 5–8 m; Q/E/R seleccionan y clic izquierdo usa en suelo; R seleccionada activa mojón al caer sobre cabeza, con rebote dirigible WASD. Shift peo. Ver docs/H4_VALIDATION.md para el estado vigente y las revisiones anteriores.

Objetivo: juego 3D web de arena física caótica, 4 participantes, humor escatológico caricaturesco, personajes con peso e inercia, caída al vacío y partidas cortas. Referencias conceptuales: Fall Guys, Gang Beasts, Party Animals y Smash Bros; no copiar assets, personajes ni niveles.

Primer encargo: ejecutar exclusivamente H0 (`prompts/H0.md`). No construir un juego completo en esta sesión. Mantener los archivos de planificación en el repo.

Prioridades de producto:

1. Un personaje entretenido de controlar.
2. Jugar local con 12 bots por defecto (0–12 disponibles) sin servidor externo.
3. Cuatro habilidades y caídas físicas divertidas.
4. Arena compacta con alturas y trampas simples.
5. Multiplayer autoritativo de cuatro participantes.

Hardware de referencia para pruebas humanas: RTX 2070 8 GB, Ryzen 7 3700X, 16 GB RAM, Windows. Objetivo 60 FPS en navegador de escritorio; no es una garantía.

Hito actual: H3 Combate, autorizado por el usuario e implementado. H4 requiere autorización posterior. Ver docs/ROADMAP.md para criterios.

## Estado tras implementación H0 — 2026-12-28

H0 está implementado, verificado localmente y aceptado por el usuario tras revisión visual (2026-12-28: «ok se ve bn»). Consultar README y el registro de ROADMAP para ejecutar y revisar la entrega. No avanzar a H1 hasta autorización explícita.

## Estado tras implementación H1 — 2026-12-28

H1 autorizado mediante «dale inicia sig paso» e implementado en feat/h1-physics-lab. Ver README para controles y docs/H1_VALIDATION.md para pruebas, mediciones y límites. El primer playtest motivó ajustes de giro y salto; está pendiente la revisión de esos cambios. No avanzar a H2 sin autorización.

## Inicio de H2 — 2026-12-28

El usuario acepta H1 con «se sienten mejor, vamos con lo siguiente» y autoriza H2. Implementar únicamente bots locales según prompts/H2.md, manteniendo pendiente la aceptación humana de H2 y cualquier avance a H3.

## Entrega H2 — 2026-12-28

Bots locales implementados. README explica cómo iniciar Entrenamiento y docs/H2_VALIDATION.md detalla las pruebas y el playtest de tres minutos pendiente. H3 no iniciado; esperar aceptación de H2 y autorización del siguiente hito.

## Entrega H3 — 2026-12-28

El usuario autoriza combate con «dale con eso». H3 implementado, sin atribuir un playtest de H2 no registrado. Ver docs/H3_VALIDATION.md y README para controles y pruebas. H4 no iniciado; esperar revisión humana y autorización.

## Laboratorios visuales de H3

Tras revisar orine y vómito, el usuario solicita Fart VFX Lab como pantalla independiente. Abrir ?lab=fart o el enlace del menú. Ver docs/FART_VFX_LAB.md para controles, arquitectura, configuración y evidencia. El escenario de prueba con plataformas está autorizado para este laboratorio; no inicia H4. Entrenamiento/vómito conservados, revisión humana pendiente.

## Entrega H4

H4 autorizado mediante «dale» tras proponer la arena vertical. El menú selecciona Arena vertical; se conserva la plataforma plana. Tres alturas, rampas, peligros, navegación bot, KOs y agarre de bordes vulnerable. Para subir hay que aguantar tres segundos y pulsar Espacio; no hay cuenta atrás. Ver docs/H4_VALIDATION.md. Pendiente aceptación humana; H5 no iniciado.

## Capa de animación y arreglos de intención

Checkpoint previo local 57fc775, etiqueta checkpoint/h4-before-animation. Animaciones procedurales de caminar/salto/caída/ataques y dash por intención implementados; trampas no encadenan derribo durante recuperación, gas de arena más legible. Ver H4_VALIDATION.md para evidencia y límites. ZIP anterior conservado por petición expresa; nueva partida no ejecutada. H4 pendiente de revisión humana.

Revisión vigente autorizada: 12 bots permanentes por defecto, cuatro placas direccionales junto a los agujeros y hélice de 6 m con impulso de derribo. Nueva entrega ZIP autorizada por el usuario; ver H4_VALIDATION.md y WINDOWS_PLAYTEST.md.

Estado vigente: lobby de partida local con doce bots por defecto, rondas/tiempo configurables, marcador Tab, podio y revancha. H muestra la información auxiliar, oculta al iniciar. Respawn de dos segundos y captura gradual del agarre. Ver docs/LOCAL_MATCH_VALIDATION.md. El último ZIP entregado conserva la versión anterior; esta revisión está disponible en el servidor de desarrollo y no se vuelve a empaquetar sin solicitud.

Inicio H5 autorizado: primera sala P2P de dos humanos, anfitrión autoritativo, WebRTC y señalización por código. Ejecutar npm run signal en una terminal y npm run dev en otra; ambos servicios están activos localmente en esta sesión. Probar con dos pestañas de http://127.0.0.1:5173/. Hasta dos bots en sala, doce por defecto en local. Ver docs/P2P_VALIDATION.md. Internet/relay TURN y cuatro humanos pendientes; sin despliegue público ni ZIP actualizado.

Revisión vigente de cámara: clic en escenario captura cursor; mover mouse gira sin botones, rueda 5–8 m suave, Escape abre menú, H permite acceder a auxiliares. Mira central durante captura. Asignación de ataques y reglas del dash conservadas en esta primera prueba; red/crossplay y El Botín en standby. Ver docs/FREE_CAMERA_VALIDATION.md.

## Trabajo actual - El Botin L1

Segunda arena local seleccionable, original conservado. Greybox segun imagen isometrica aprobada, antes de mercancias/robos/doradas. Ver [AUDIT](docs/loot/AUDIT.md), [plan](docs/loot/IMPLEMENTATION_PLAN.md), [layout](docs/loot/ARENA_LAYOUT.md) y [pruebas](docs/loot/TEST_PLAN.md). Requiere revision humana de geometria, colisiones y circulacion antes de L2. Multiplayer en pausa.

## Trabajo vigente - El Botin L2 autorizado

Usuario pide continuar con mercancia basica tras greybox: una normal, F recoge, transporte sobre cabeza con manos, perdida por derribo/colgado/KO y recuperacion fisica. Ver docs/loot/LOOT_STATE_MACHINE.md y TEST_PLAN.md. L3 entregas, L4 spawns multiples, L5 robo y L6 doradas siguen pendientes de aprobacion. Ambas arenas y combate actual conservados; red en pausa.

Ultimo playtest autorizado:180s en El Botin con3bots y fiscalizador independiente, cuenta3-2-1-YA implementada. Video y363 muestras en test-results/loot-match-3min-observed-v1; hallazgos en docs/loot/PLAYTEST_3MIN.md. Pendientes: ritmo del objetivo/IA futura, ayudante tras respawn y ruido HUD. No repetir otra partida larga ni avanzar fases sin pedido.

Regla vigente de UI: SIEMPRE iniciar con HUD auxiliar oculto, incluidos reinicio, nueva ronda y revancha; H lo muestra. Mantener skills y feedback esencial. Ajuste autorizado actual: rampas sin derribo automatico, caca/golpes conservan derribo; bots buscan mercancia y cambian ruta al atascarse. Validacion en docs/loot/RAMP_AI_FIX_VALIDATION.md. No repetir partida de3min sin pedido.
