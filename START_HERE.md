# Inicio de proyecto

Estado: H0 y H1 aceptados por el usuario. H4 autorizado e implementado; pendiente de playtest y aceptación humana.

Última revisión de H4: arena abierta de 32 × 32 m, sin cubos centrales ni rampas y con cuatro agujeros interiores reales. Cámara manual con botón derecho; Q/E/R seleccionan y clic izquierdo usa en suelo; R seleccionada activa mojón al caer sobre cabeza, con rebote dirigible WASD. Shift peo. Ver docs/H4_VALIDATION.md para el estado vigente y las revisiones anteriores.

Objetivo: juego 3D web de arena física caótica, 4 participantes, humor escatológico caricaturesco, personajes con peso e inercia, caída al vacío y partidas cortas. Referencias conceptuales: Fall Guys, Gang Beasts, Party Animals y Smash Bros; no copiar assets, personajes ni niveles.

Primer encargo: ejecutar exclusivamente H0 (`prompts/H0.md`). No construir un juego completo en esta sesión. Mantener los archivos de planificación en el repo.

Prioridades de producto:

1. Un personaje entretenido de controlar.
2. Jugar local con 0–3 bots sin servidor externo.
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
