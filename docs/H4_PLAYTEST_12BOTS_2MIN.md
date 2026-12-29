# Prueba grabada: doce bots, dos minutos

## Alcance y método

Solicitud del usuario: grabar una partida con doce bots; duración reducida de tres a dos minutos. Ejecutada una sola partida en Chromium, con doce instancias reales de BotBrain y un humano asistido por teclado/ratón (13 participantes). Se preservan el mapa, física, balance, IA y animaciones vigentes. Lectores de desarrollo consultan snapshots/cámara sin escribir transforms ni cooldowns. Las fases de 20 s son orine, vómito, R, exploración, mixto y R; UI reducida desde el segundo 12 y órbita manual desde el 58.

Tiempo final: **121,20 s de simulación**, ~121,14 s de reloj incluyendo cierre/pausa. **237 muestras**, sin errores de ejecución ni valores no finitos. Video de 123,64 s contando carga y cierre: 960×600, 25 FPS; MP4 H.264 y original WebM VP9. Es una prueba automatizada asistida, no un playtest humano ni una validación de balance para trece jugadores.

## Adaptación mínima para cargar doce bots

Entrenamiento normal conserva 0–3 bots. `?stress=12` en desarrollo añade una opción 12 y activa `stressTest: true`, validado hasta doce bots. El build de distribución no muestra esta opción. Se calculan grupos de colisión para los trece actores, evitando excluir a los bots posteriores al cuarto o permitir colisiones con sus propias extremidades. Puntos adicionales separados sobre suelo existente; no hay mapa ni colliders nuevos. Se reutiliza la paleta de cuatro colores.

## Resultados

| Métrica                                                |                       Resultado |
| ------------------------------------------------------ | ------------------------------: |
| Participantes / bots                                   |                         13 / 12 |
| Caídas totales / KOs acreditados                       |                         57 / 49 |
| Humano: KOs / caídas                                   |                           2 / 9 |
| Eventos de mojón aéreo observados                      |                2, ambos de bots |
| FPS mediano / P10                                      |                   17,42 / 12,73 |
| Frame mediano / P95                                    |                57,41 / 86,10 ms |
| Coste medio por tick, mediana / P95                    |                0,633 / 0,797 ms |
| Máximo cuerpos / joints                                |                         68 / 54 |
| Máximo partículas de gas observado                     |                             409 |
| Error de articulación máximo                           | 0,845 m, aislado durante agarre |
| Muestras con valores no finitos / errores de ejecución |                           0 / 0 |

Renderer: ANGLE Vulkan **SwiftShader por software**, con grabación y capturas. Los FPS anteriores no representan la RTX 2070 del usuario y no demuestran un límite de GPU real. Solo hubo un frame limitado por el acumulador. Las advertencias del driver son de ReadPixels en capturas, sin excepciones del juego.

| Actor       | KOs | Caídas |
| ----------- | --: | -----: |
| Tú asistido |   2 |      9 |
| Bot 1       |   3 |      4 |
| Bot 2       |   3 |      6 |
| Bot 3       |   1 |      5 |
| Bot 4       |   4 |      4 |
| Bot 5       |   5 |      3 |
| Bot 6       |   2 |      6 |
| Bot 7       |   5 |      1 |
| Bot 8       |   6 |      5 |
| Bot 9       |   0 |      5 |
| Bot 10      |   6 |      4 |
| Bot 11      |   4 |      5 |
| Bot 12      |   8 |      0 |

Todos los bots usaron las cuatro habilidades. Se observaron pausa final, respawn, agarre, subida, reacciones de golpe, alivio, celebración y frenada. El humano intentó R con cuatro saltos, pero no acertó mojón aéreo; esta ejecución no valida su facilidad de uso humana.

## Problemas encontrados y pendientes

1. **Cámara durante respawn:** a ~90 s la captura muestra principalmente vacío/esquina de suelo mientras reaparece el humano. Se pierde la lectura del combate durante esa transición. Prioridad de revisión visual.
2. **Pico de articulación al colgar:** Bot 7 registra error 0,845 m a 96,105 s en agarre del hueco sur. El siguiente máximo de toda la sesión es 0,109 m; no se observa divergencia sostenida. Revisar tensión/contactos del agarre antes de considerar estable una sesión de trece personajes. No se atribuye una causa sin reproducción dirigida.
3. **Interrupciones con mucha gente:** humano sin control ~40,92 s contando muerte/respawn, agarre, stun y derribo; tramo continuo downed/recovering de ~4,49 s. Bot 8 tuvo ~4,77 s. Investigar si presión de varios rivales mantiene demasiado tiempo la recuperación. Son estimaciones muestreadas, no mediciones exactas por tick.
4. **Identificación:** cuatro colores repetidos entre trece personajes dificulta reconocer rivales al ocultar UI. No se agregaron colores/nombres flotantes durante la partida.
5. **Rendimiento:** medición software baja; repetir en GPU real solo si el usuario lo pide. No optimizar física ni bajar calidad basándose únicamente en SwiftShader.

No se corrigen estos hallazgos en esta tarea ni se repite la partida automáticamente. H4 permanece pendiente de aceptación humana; sin H5, paquete nuevo ni push.

## Evidencia y comprobaciones

Directorio local ignorado por Git: `test-results/playtest-12bots-2min/`.

- `partida-12bots-2min.mp4`: video de consulta (~7,98 MB).
- `partida-12bots-2min.webm`: grabación original (~18,50 MB).
- `run.mjs`, `analyze.py`: protocolo y análisis reproducibles.
- `telemetry.json`, `summary.json`, capturas cada 15 s y `final.png`.
- Ejecución: `node test-results/playtest-12bots-2min/run.mjs`; análisis: `python test-results/playtest-12bots-2min/analyze.py`. El runner protege el directorio de grabación original si ya existe al preparar la ejecución; para repetir usar otro directorio.

`npm run lint`, `npm run build` (incluye typecheck) correctos. `npm test -- --reporter=dot`: **113 tests / 23 archivos correctos**, incluidas máscaras de colisión entre cada par de los trece actores, exclusión propia, puntos separados, validación de límite y diez segundos simulados de carga/reset/dispose. Esa prueba corta pasa, pero la grabación larga detectó el pico de agarre descrito; no se considera una validación exhaustiva de estabilidad.

Regresi�n de navegador posterior al build: `npm run test:e2e -- --grep "training menu starts" --output=test-results/twelve-bots-normal-regression`: 1/1 correcto, cubre inicio/reset/retorno a men� con 0�3 bots. El modo de doce bots queda cubierto por la grabaci�n real.
