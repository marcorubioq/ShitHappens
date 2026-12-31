# Playtest observado y grabado — El Botín con hélice

## Alcance

Solicitud: probar FPS, ping y comportamiento con agentes fiscalizadores y grabación. Configuración: una ronda de 180 segundos de simulación, dos humanos automatizados y once bots (13 participantes; el invitado reemplaza un bot). Movimiento y ataques mediante teclado/mouse normales; sin comandos que alteren el mundo. HUD auxiliar oculta.

Anfitrión 1280×720 grabado; invitado 640×480. Dos clientes WebRTC en el mismo equipo, señalización local. DEV con observador de snapshot existente. Renderizador confirmado ANGLE SwiftShader (software). Los FPS y el RTT bajo esta carga no representan RTX 2070 ni Internet.

## Evidencia

Artefactos locales en test-results/observed-match: match-3min.webm, summary.json, telemetry.json, samples.ndjson, environment.json, capturas periódicas y final.png. El directorio está ignorado por Git. El arnés run.mts conserva la configuración de esta ejecución.

Hubo intentos de preparación descartados por un fallo de instrumentación: las funciones serializadas por tsx dependían de __name en el navegador. Se corrigió el arnés, sin modificar el juego. Los resultados válidos corresponden exclusivamente a la corrida con samples.ndjson y summary.json final; setup-attempt no se incluye en las estadísticas.

## Método

FPS efectivo = número de intervalos rAF dividido por su duración total. Percentiles de frame calculados sobre intervalos individuales; stepMs del juego es promedio de ticks en ventanas, no percentil de tick individual. Ping de aplicación medido sobre ping/pong reales RTCDataChannel usando reloj monotónico. Contadores de bytes son payload JSON, sin overhead de transporte. No se inyectó latencia ni pérdida artificial.

Tres agentes revisan rendimiento, red y gameplay por separado. La revisión estática y la telemetría se distinguen de los hechos visibles. No se modifican mecánicas durante la medición.

## Resultados medidos

Corrida completada: 180 s simulados en 186,70 s desde inicio del flujo de partida (incluye cuenta inicial), 274 muestras de snapshot, cero errores JavaScript y cero cierres RTC. Video de 191 s con preparación y cierre, WebM y MP4. No se hizo otra ronda completa después.

| Métrica              |        Anfitrión |         Invitado |
| -------------------- | ---------------: | ---------------: |
| FPS efectivo por rAF |            13,36 |            14,83 |
| Frame p95 / p99      | 133,4 / 183,3 ms | 116,6 / 150,0 ms |
| Frame máximo         |         250,0 ms |         233,3 ms |
| RTT app mediana      |          93,5 ms |          83,9 ms |
| RTT app p95          |         308,0 ms |         361,2 ms |
| RTT app máximo       |         666,5 ms |         616,8 ms |
| Muestras RTT únicas  |              186 |              186 |

Step de simulación: mediana de promedios de ventana 2,63 ms, p95 de esos promedios 4,49 ms y máximo 15,49 ms; excluye render y creación posterior de snapshot. No equivale a coste total de CPU ni percentiles de ticks individuales. En tramo playing después de sim10 s, simulación/tiempo real = 0,9817 (aprox. 1,83 % más lenta). Se observaron 131 cappedFrames acumulados al último playing.

Payload anfitrión→invitado: 132,58 MB, promedio 5,68 Mbit/s. Retorno: 0,81 MB. Cola máxima observada antes de enviar: 394.674 bytes host. Diferencia muestreada host−guest: mediana 33,3 ms, p95 116,7 ms, máximo 283,3 ms; no equivale a ping ni mide pérdida de paquetes. No se registraron tiempos de llegada de todos los snapshots ni sus secuencias: no afirmar tasa de pérdida.

## Gameplay fiscalizado

- 14 entregas, 103 KOs y 137 caídas entre los 13 personajes.
- Fórmula puntos = entregas × 5 + KOs correcta en los 13 participantes.
- Bot 7: 21 puntos (2 entregas, 11 KOs). Bot 9: 21 puntos (1 entrega, 16 KOs). Desempate por entregas correcto; podio coincide.
- Mayor intervalo muestreado de respawning: 2,97 s. Sin espera prolongada por puntos bloqueados observada.
- Mayor inmovilidad activa de bot detectada: 0,88 s, excluyendo aire, derribo, agarre, stun, carga, canalización, preparación y respawn. No se detectó atasco sostenido.
- Humanos automatizados no entregaron; no se infiere dificultad de control humano del arnés. Las 137 caídas requieren revisión de sensación humana para juzgar balance.
- HUD auxiliar oculta en capturas. Tabla final desplazable; ver solo cinco filas en captura 720p no indica pérdida de resultados.

## Problemas y prioridades

1. **Ruta hacia la hélice confirmada:** seis aristas cruzan el radio de peligro y se conservan como enlaces bidireccionales. El filtro distingue entrada/salida durante construcción, pero el solver trata los enlaces como simétricos. Ruta reproducida desde (-19,6; 0,7; -4,2) a (-18,2; 0,7; 2,8), pasando por nodo interior (-16,8; 0; 1,4). Es fallo de política de rutas. Solo dos muestras de un bot dentro del radio en la partida; no se atribuyen golpes/caídas concretos sin evidencia temporal suficiente.
2. **Payload de red alto:** snapshots completos a 20 Hz consumen 5,68 Mbit/s con un invitado en este escenario. Nueve invitados equivalentes darían aproximadamente 51 Mbit/s de subida de payload: extrapolación, no medición. Revisar representación/deltas antes de escalar pruebas por Internet.
3. **Frames lentos en entorno software:** ambos clientes sufren intervalos largos. Render software, efectos, grabación y dos páginas comparten CPU. No hay prueba suficiente para atribuirlo exclusivamente a Rapier, partículas o al hardware del usuario. Próximo diagnóstico útil: la misma escena en GPU real y medir render/snapshot/step por separado.
4. **Balance por observar:** hubo más puntos por KOs (103) que por entregas (70). Puede favorecer combate sobre objetivo; no se cambian números a partir de una sola partida automatizada.

## Cierre

Agentes independientes fiscalizaron rendimiento, red y gameplay. El MP4 se convirtió desde el WebM sin modificar velocidad ni contenido del juego. No se modificó código de producto, no se regeneró ZIP y no se hizo push. Quedan autorizaciones futuras separadas para corregir hallazgos; esta tarea entrega evidencia, no declara el hito aceptado.
