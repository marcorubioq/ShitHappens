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

## L2 - pruebas de mercancia basica

loot-system.test.ts: recogida y simultaneidad, propietario unico y pool fijo, impacto leve vs derribo, impulso heredado y recogida inmediata por otro actor, colgado/respawn, fin/reset de ronda, permanencia de repisa inferior, recuperacion de vacio y penetracion, rango y pared, secuencia F obsoleta, recogida automatica opcional, limite de velocidad y sesion original sin loot. Recorrido con PlayerInput verifica recoger, saltar y disparar conservando la mercancia.

loot-carry.spec.ts: recorrido humano con teclado hasta la mercancia, F manual, pose visual, salto, liberacion mediante impacto de prueba. Recorrido dirigido, no partida grabada ni playtest humano. Ajuste del test: direcciones WASD se calculan respecto al yaw real de camara para no confundir controles con coordenadas del mapa.

Revisar manualmente apoyo de manos, seguimiento en giros, perdida en combate y claridad del aviso F. Aun no existen entregas, robo, doradas o spawns multiples. No ejecutar una partida grabada ni generar ZIP sin solicitud.

### Resultados L2 y referencias de API

- Lint y typecheck correctos; build correcto con advertencia preexistente de bundle grande.
- Suite global: 144 assertions aprobadas en 32 archivos, pero ejecucion no limpia: un ECONNRESET asincrono en apps/server/src/signaling-server.test.ts, incidencia preexistente registrada en la tarea anterior. No se altera ni suprime ese test. Log test-results/loot-l2-unit-full.txt.
- Nueve pruebas dirigidas de LootSystem aprobadas por separado. Se distinguen de playtest humano.
- Prueba manual automatizada con teclado y F, salto y derribo aprobada en 26.2 s, captura normal-overhead-carry.png en test-results/loot-l2-north-route. Los intentos iniciales del script fallaban al usar direcciones fijas o atravesar coberturas; se corrigio el recorrido del test por la estacion norte, sin cambiar geometria/fisicas para aprobarlo.
- Referencias consultadas: [Rapier RigidBody.setEnabled](https://rapier.rs/javascript3d/classes/RigidBody.html#setEnabled), [World.intersectionWithShape](https://rapier.rs/javascript3d/classes/World.html#intersectionWithShape). Firmas contrastadas con declaraciones de Rapier 0.21.0 instalado; lockfile conservado.

Bateria final de navegador: loot-carry, loot-greybox, free-camera, vomit-charge: 7/7 pruebas aprobadas en 54.1 s. Captura revisada en test-results/loot-l2-browser-final/loot-carry-F-collects-a-no-47906-k-and-releases-on-knockdown-chromium/normal-overhead-carry.png. Multiplayer sigue en pausa; no se ejecuta una prueba entre clientes ni una partida grabada, ni se genera ZIP.

El panel nuevo LootDebug se muestra solo con import.meta.env.DEV; no se muestra en builds de distribucion. Usa los validadores compartidos y reinicia sesion completa al aplicar.

## Partida de180s solicitada con fiscalizador

Ver [informe](PLAYTEST_3MIN.md). Una unica partida real grabada de180s+3s countdown con3bots y humano asistido. Confirma recogida humana/bot, perdida por derribo/borde/KO, recuperacion por vacio y fin de ronda. No marca L2 aprobado ni habilita entregas.

## Correccion de rampas y objetivos autorizada

Ver [validacion](RAMP_AI_FIX_VALIDATION.md):24 recorridos sin derribo espontaneo y trampa real en rampa conserva resbalon; objetivos y alternativa de ruta verificados, recogida bot en prueba corta;8 pruebas Chromium correctas. No se repite la partida larga. Suite global173 assertions aprobadas con el error asincrono conocido de senalizacion.
