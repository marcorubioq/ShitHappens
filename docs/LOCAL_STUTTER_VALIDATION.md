# Tirones locales con bots

Encargo: pausar UI V3 y diagnosticar el ZIP local con bots. Usuario reporta caidas repentinas y camara mas fluida que personajes; mapa y cantidad concreta todavia no confirmados. No afirmar que se reprodujo exactamente su caso. No publicar ni empaquetar automaticamente.

## Hallazgos y cambios

El Botin con 12 bots presenta picos de CPU al buscar rutas. arenaRoute escaneaba todas las aristas por cada nodo y ordenaba el conjunto abierto repetidamente. route-search.ts prepara adyacencia/pesos geometricos una vez por referencias de nodos/aristas y usa min-heap con desempate por indice, el mismo que antes. Costes de aristas bloqueadas se consultan en cada busqueda; no se cachean decisiones dinamicas. Test oracle compara 96 rutas exactas con algoritmo anterior, incluidos bloqueos. Sin interpolar/teletransportar cuerpos ni cambiar sus contactos.

LocalGameSession asigna fases 0..intervalo-1 a BotBrain: evita que doce decisiones caigan siempre juntas. Frecuencia configurada (8 Hz, intervalo redondeado a 8 ticks) y reactionSeconds conservados; primer calculo se reparte en hasta 7 ticks / 117 ms. Recuperacion/reset mantienen fase; no hay ventaja en masas, impulsos, cooldowns ni inputs. Test verifica maximo dos decisiones por tick con doce bots en condiciones controladas y cadencia por bot.

LiquidCollision prepara geometry.boundingBox una sola vez para descartar rayos cosmeticos que no alcanzan una malla, en vez de recorrer sus triangulos. Three transforma esos rayos con matrixWorld, por lo que funciona tambien con la helice movil y mallas rotadas. Test conserva el contacto esperado en una caja rotada y descarta el segmento que pasa por encima. Ver [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html), computeBoundingBox; Three 0.188 instalado.

UI V3 permanece sin terminar. App usa TrainingMenu por defecto y V3 solo con ?ui=v3. Trabajo de integracion y helpers preservados; adaptaciones incompletas de seis tests se guardaron en test-results/ui-v3-paused-tests y se restituyeron sus versiones previas para conservar regresion de interfaz anterior. No completar UI en esta tarea.

## Mediciones reales de CPU

Script reproducible: node --import tsx scripts/diagnostics/profile-simulation.mts. Cada escenario corre 720 ticks sinteticos con 0/3/12 bots y snapshots; excluye primeros 61 ticks. No es partida de tres minutos ni playtest humano.

| El Botin / 12 bots |  Inicial | Optimizacion final |
| ------------------ | -------: | -----------------: |
| Mediana step       |  0.61 ms |            1.29 ms |
| p95 step           |  9.34 ms |            4.97 ms |
| p99 step           | 26.47 ms |            8.12 ms |
| Maximo step        | 34.58 ms |           12.90 ms |

La mediana sube al repartir trabajo antes concentrado; los picos bajan. Son muestras cortas, sin garantizar mismos resultados en otros equipos. Objetivo de presupuesto a 60 Hz: 16.67 ms para el frame completo, no solo fisica. Valores/artefactos: test-results/perf-local-initial-observed.json y perf-local-final.json. La copia inicial se conserva a partir de la salida registrada antes de que el script reutilizase su archivo de salida. Variantes intermedias y perfiles tambien preservados.

## Navegador y limites

Comparacion corta ZIP frente a build optimizada intermedia (rutas/bounds): dos muestras de 8 segundos con 12 bots, 1280x720. CPU por frame p95 30.1 -> 20.7 ms; p99 39.3 -> 27.3 ms. No se usa para prometer FPS en RTX 2070: SystemInfo confirma ANGLE_SWIFTSHADER y GPU por software en Chromium automatizado. Tampoco es validacion final del desfase de la IA, conectado despues de esta comparacion. Evidencia en test-results/perf-browser-final.json, perfiles y perf-gpu-info.json. Primera comparacion con servidor DEV tuvo ruido y no se reporta como mejora.

No se midio en el PC del usuario, ni se diagnostico VRAM/RAM/driver como causa. El equipo visible en esta sesion es distinto de su hardware de referencia. Una optimizacion de CPU concreta no demuestra resolver todo su problema. Proximo paso: probar version corregida con mismo mapa/bots/resolucion y, si persiste, medir en su navegador real.

## Verificacion

- npm test -- --reporter=dot: 181 tests / 35 archivos correctos, incluyendo rutas equivalentes, fases de bots y contactos cosmeticos.
- npm run lint: correcto. npm run typecheck: correcto. npm run build: correcto con aviso de bundle grande existente.
- Chromium, HUD oculto/inicio/reset y greybox/mapas/F6: 2/2 correctos en test-results/perf-browser-smoke. Se repiten tras integrar la fase final en la build de comprobacion.
- No nueva partida larga, ZIP, push ni cambios al archivo ya subido a Drive.
