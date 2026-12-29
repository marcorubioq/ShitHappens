# Plan El Botin

## L0 - Auditoria

Entregables: AUDIT.md, GDD del usuario conservado, ARENA_LAYOUT.md, BALANCE_CONFIG.md, TEST_PLAN.md. Referencias reales del codigo y medidas, separacion de H5 online. Sin aceptacion automatica.

## L1 - Greybox estatico autorizado

Datos nuevos shared/factory-arena.ts. Physics factory-arena-physics.ts. Navegacion factory-navigation.ts. Render factory-arena-view.ts. Integracion minima en TrainingOptions, LocalGameSession, scene, main, TrainingMenu y consultas cosmeticas de suelo. Conservar la arena original y laboratorios. Deshabilitado en P2P.

Aceptacion: seleccion independiente local; octagono, rutas en bucle, atajos, dos estaciones placeholder, rampas, coberturas y caidas reales; niveles inferiores con regreso por rampas; suelo/render coherentes; bots usan grafo existente generalizado mediante datos; controles y combate reutilizados; colliders inspeccionables; camara actual mas inspeccion superior/isometrica; lint/typecheck/tests/build y prueba dirigida navegador sin errores. Imagen aprobada recibida antes del greybox; validacion geometrica y balance humano pendientes.

Detenerse tras L1 para revision. No construir mercancías, scoring de entregas, robos, doradas, cuenta de preparacion, arte final, audio ni peligros dinamicos.

## Fases futuras no implementadas

L2 mercancia basica; L3 entregas/puntuacion; L4 spawn multiples; L5 robo; L6 doradas; L7 estrategia bots; L8 peligros dinamicos; L9 recuperacion de mercancias; L10 HUD/audio; L11 expresiones; L12 playtest/balance; L13 arte solo con aprobacion.

## L2 - Mercancia basica autorizada por el usuario

Usuario confirma avanzar con el ciclo propuesto: F recoge una caca normal, ambas manos la sostienen sobre la cabeza, conserva locomocion/salto/habilidades, cae por derribo/colgado/KO y se recupera si inaccesible. No es autorizacion para entregas, scoring, robo, doradas, spawns multiples o trampas dinamicas.

Archivos: shared/loot.ts, PlayerInput.interactPressed opcional, TrainingOptions.lootConfig y TrainingSnapshot.loot; simulation/gameplay/loot-system.ts integrado en LocalGameSession; client/rendering/loot-view.ts y pose visual de brazos; LootHud, LootDebug, interpolacion por revision. Arena original sin sistema de loot. Bots solo intentan recoger oportunistamente al estar cerca, usando PlayerInput; estrategia de botin queda en L7.

Aceptacion tecnica: identidad/propiedad unica, simultaneidad por ID, entrada F consumida una vez, fisica desactivada transportando, impactos leves conservan objeto, derribo/agarre/KO liberan, mantiene repisa accesible, recupera vacio/penetracion, limite de velocidad, pooling/reset y regresiones existentes. Validacion humana del transporte pendiente. Detenerse tras L2, L3 no autorizado automaticamente.
