# Plan El Botin

## L0 - Auditoria

Entregables: AUDIT.md, GDD del usuario conservado, ARENA_LAYOUT.md, BALANCE_CONFIG.md, TEST_PLAN.md. Referencias reales del codigo y medidas, separacion de H5 online. Sin aceptacion automatica.

## L1 - Greybox estatico autorizado

Datos nuevos shared/factory-arena.ts. Physics factory-arena-physics.ts. Navegacion factory-navigation.ts. Render factory-arena-view.ts. Integracion minima en TrainingOptions, LocalGameSession, scene, main, TrainingMenu y consultas cosmeticas de suelo. Conservar la arena original y laboratorios. Deshabilitado en P2P.

Aceptacion: seleccion independiente local; octagono, rutas en bucle, atajos, dos estaciones placeholder, rampas, coberturas y caidas reales; niveles inferiores con regreso por rampas; suelo/render coherentes; bots usan grafo existente generalizado mediante datos; controles y combate reutilizados; colliders inspeccionables; camara actual mas inspeccion superior/isometrica; lint/typecheck/tests/build y prueba dirigida navegador sin errores. Imagen aprobada recibida antes del greybox; validacion geometrica y balance humano pendientes.

Detenerse tras L1 para revision. No construir mercancías, scoring de entregas, robos, doradas, cuenta de preparacion, arte final, audio ni peligros dinamicos.

## Fases futuras no implementadas

L2 mercancia basica; L3 entregas/puntuacion; L4 spawn multiples; L5 robo; L6 doradas; L7 estrategia bots; L8 peligros dinamicos; L9 recuperacion de mercancias; L10 HUD/audio; L11 expresiones; L12 playtest/balance; L13 arte solo con aprobacion.
