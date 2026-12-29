# Verificacion L1

## Pruebas dirigidas automatizadas

- Octagono real, esquinas vacias, cuatro sectores de caida, repisas inferiores y spawns con apoyo.
- Rayos Rapier contra todas las rampas coinciden con la consulta geometrica; ausencia de base oculta en un hueco.
- Grafo conecta centro, spawns, estaciones y plataformas de recuperacion.
- Controlador dinamico llega a una estacion sin salto forzado y se recupera; no teletransporte durante locomocion.
- Controlador asciende desde una repisa inferior sin necesitar salto.
- Labios expuestos permiten agarre; juntas internas no.
- Medicion del salto a carrera para escala del mapa.
- Tres bots emiten inputs normales durante 300 ticks; posiciones finitas y articulaciones acotadas. Rechaza dos humanos en greybox.
- Chromium: seleccion original/nuevo, defaults 3 bots y 90 s, movimiento breve, F6 cuatro vistas sin abrir lobby involuntariamente, regreso al original sin errores JS.

## Comandos

npm run lint; npm run typecheck; npm test -- --maxWorkers=1 --reporter=dot; npm run build; npm run test:e2e -- tests/e2e/loot-greybox.spec.ts tests/e2e/free-camera.spec.ts tests/e2e/vomit-charge.spec.ts tests/e2e/arena.spec.ts tests/e2e/fart-lab.spec.ts --workers=1 --output=test-results/loot-greybox-final

Resultados L1: lint y typecheck correctos; build correcto con aviso preexistente de chunk grande. Vitest secuencial: 134/134 tests, 31 archivos. Primera ejecucion paralela: 134 assertions aprobadas pero error asincrono ECONNRESET en limpieza del test existente de senalizacion; ejecucion secuencial completa sin errores, sin modificar ni suprimir ese test. Las pruebas de red no se ejecutan; el test unitario del servidor de senalizacion sigue siendo parte de regresion existente.

## Revision humana requerida

Recorrer ambos sentidos de cada bucle, subir y bajar rampas, caer a repisas y volver, comprobar visibilidad tras paredes, combatir en accesos y revisar escalas contra imagen aprobada. No ejecutar partida grabada ni empaquetar sin nueva solicitud. El usuario valida antes de L2.

Casos de recogida, robo, doradas, duplicaciones y scoring del GDD se agregan solo en las fases que implementen esas reglas.

Chromium final: 11/11 pruebas correctas (1.2 min de bateria automatizada, no partida grabada). Incluye cuatro regresiones de arena original, dos de Fart VFX Lab, tres de camara/captura de mouse, carga de vomito y seleccion/inspeccion/regreso del greybox. Capturas en test-results/loot-greybox-final/loot-greybox-local-factory-2c5bd-nd-exposes-inspection-views-chromium/ (factory-isometric.png, factory-top.png, factory-free.png).

Limites L1: agarre en labios planos expuestos; costados de rampas no ofrecen agarre nuevo. Marcadores de inodoros/tuberia son visuales y no interactivos. No se valida estrategia de transporte ni rendimiento de GPU real. No se ha ejecutado nueva prueba entre equipos.
