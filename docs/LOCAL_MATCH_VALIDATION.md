# Validación del ciclo de partida local

## Cambio autorizado

Lobby con configuración de bots, cantidad de rondas y duración, marcador con Tab, resultado final con podio (primero baila, segundo salta, tercero idle), revancha y revisión de respawn/agarre. Aclaración del usuario: datos auxiliares ocultos de forma predeterminada, H los muestra. Valores iniciales editables: doce bots, tres rondas de 120 segundos.

Rama local feat/local-rounds-lobby-podium. Se conservan cambios anteriores sin sobrescribirlos. Alcance exclusivamente local, sin servidor/networking, nuevo ZIP, push ni aceptación automática de hitos.

## Resultado funcional

- RoundMatch cuenta ticks de simulación; pausa/lobby/pestaña oculta detienen el reloj. Rondas de 30–600 s y 1–9 rondas, validadas en ambos lados.
- KOs acumulados, menos caídas como desempate y puestos compartidos en empate completo. Contabilización una sola vez por ronda.
- Simulación detenida en resumen y final. Siguiente ronda reinicia mundo/vidas/efectos/combate conservando totales; revancha reinicia también totales y número de ronda, con parámetros conservados.
- Tab muestra marcador durante juego, sin pausar. H muestra auxiliares de laboratorio. Tiempo, ronda, habilidades y avisos físicos siguen visibles en la vista limpia.
- Podio de presentación con copias visuales de hasta tres personajes; geometrías, materiales, RAF y renderer se liberan al salir. Primero baila, segundo salta, tercero usa idle simple; sin música. La arena deja de dibujarse durante resultados para evitar render doble permanente.
- Respawn predeterminado de 2 s, cámara más alta mirando suelo de arena durante caída/muerte, retorno suave conservando yaw manual. Aparición segura anterior conservada; no se añade invulnerabilidad.
- Captura del agarre desde el anclaje actual real del torso; punto cinemático se aproxima al borde a un máximo de 3 m/s. Rechaza velocidad total >12 m/s. Conserva espera de 3 s para subir, manos separadas y liberación por impactos.

## Pruebas reales

`npm test -- --reporter=dot`: **120 tests / 27 archivos correctos**. Incluye validación, frontera exacta de tiempo, congelación del mundo, suma única, empates, siguiente ronda y revancha; encuadre durante muerte y conservación de yaw; baile/salto/idle diferenciados y pausa de presentación.

La prueba de agarre inclinado organiza el rig articulado en cuatro inclinaciones, con velocidad descendente de 3 m/s, y observa 240 ticks por caso. Picos de error de extremidades: 0,001088 / 0,000586 / 0,000771 / 0,001209 m. El agarre no cambia la posición al crearlo, permanece listo para subir tras 3 s y un impacto lo libera sin cuerpos residuales. **No es un A/B con la grabación anterior:** condiciones dirigidas distintas; no prueba que nunca pueda ocurrir tensión bajo trece personajes.

`npm run lint` y `npm run build` (incluye typecheck): correctos. Se conserva la advertencia conocida de tamaño del bundle (~5,28 MB / 1,93 MB gzip).

Regresiones Chromium:

- Primera ejecución, test-results/local-match-flow: **15 correctos / 2 fallidos**. Un caso conservaba el nombre anterior del diálogo del menú y otro comparaba innerText tabulado de tabla con textContent, aunque sus datos permanecían congelados. Corregidos ambos tests.
- Repetición dirigida, test-results/local-match-fixes: ciclo real de dos rondas de 30 s con dos bots **correcto**, incluye lobby, configuración inválida, H/Tab, pausa del reloj, resumen, transición, podio animado y revancha con KOs a cero. El caso de vuelta desde laboratorio no pudo navegar al terminar el servidor preview compartido con la primera ejecución; la traza muestra chrome-error://chromewebdata/. No se presenta como aprobado.
- Nueva ejecución con servidor propio, test-results/local-match-respawn-lab: **2/2 correctos**. Cubre regreso del laboratorio al lobby y caída interior/respawn seguro, con activación y desactivación del encuadre general.
- Todas las regresiones solicitadas tienen cobertura correcta entre esas ejecuciones; no se afirma un 17/17 en una sola pasada. No se grabó ni repitió una partida de tres minutos.

## Inspección visual

Capturas bajo test-results, ignoradas por Git:

- local-match-lobby-default.png: lobby actual a 1280×800; doce bots, tres rondas y 120 s visibles. Panel de 720×639 px dentro del viewport.
- local-match-clean-hud.png y local-match-scoreboard.png: partida real, información auxiliar oculta por defecto y tabla Tab.
- local-match-round-results.png y local-match-podium.png: flujo real hasta final con tres participantes. Tras esta inspección se acercó la cámara del podio para dar más protagonismo a los personajes.
- local-match-podium-layout.png: comprobación visual aislada del componente real con trece filas de muestra a 1280×800, cámara final más cercana, tabla con scroll y botones accesibles. No representa una partida adicional. Revancha de la fixture desmonta el canvas del podio y deja solo el canvas original; sin errores de página.
- local-match-respawn-overview.png: partida real durante respawn, arena visible en lugar de vacío.

Servidor de desarrollo HTTP 200 en http://127.0.0.1:5173/.

## Límites y revisión humana

Balance de tres rondas/duración, tacto de cámara, tensión de agarre con grupos grandes y rendimiento de trece personajes en GPU real pendientes de revisión humana. Las animaciones son procedurales sobre el placeholder actual. No se implementa online, temporizador de servidor ni se modifica el laboratorio de vómito/peo. El ZIP Windows entregado anteriormente conserva su versión; esta tarea no lo regenera.
