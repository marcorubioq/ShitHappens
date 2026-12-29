# Partida de tres minutos: centro abierto

## Cambio solicitado

Se eliminan los dos bloques centrales (middle/summit), sus colliders, nodos elevados y agarres de las caras antiguas. El suelo central queda a Y=0, sin soportes invisibles. Los tres spawns elevados bajan al suelo y la barra gira a Y=0,42 con su pivote apoyado. Se conservan extensión de 32 × 32 m, cuatro agujeros, hielo, trampolín, agarres reales y efectos. El menú identifica el escenario como Arena abierta; el laboratorio independiente conserva sus plataformas.

## Método y resultado

Sesión real en Chromium de **180,85 s de simulación**, 180,92 s de reloj y **626 muestras**, grabada íntegramente. Control asistido con teclado/ratón y tres bots, misma configuración base y seed. No hubo errores de ejecución ni cambios de reglas durante la partida. Dos agentes revisaron dependencias y lógica sin editar la versión grabada.

Se conserva el protocolo de seis fases (chorro, vómito, R, exploración, mixto, R). La fase 90–120 s explora el centro a nivel del suelo en vez de buscar una cima eliminada. A 88,17 s se añade un giro manual de cámara para comprobar persistencia tras respawn. UI reducida desde el segundo 12. Los lectores inyectados solo consultan snapshots y cámara: no escriben transforms, cooldowns ni resultados.

**No es un A/B aislado:** además del mapa, esta versión incluye las correcciones de movimiento, HUD, recuperación e IA implementadas tras la primera sesión. Cambia parte de la ruta y se añade una maniobra de cámara. Las cifras describen estas dos ejecuciones asistidas; no prueban causalidad exclusiva de quitar cubos, dificultad humana ni balance competitivo.

| Métrica                                                    | Partida anterior | Centro abierto |
| ---------------------------------------------------------- | ---------------: | -------------: |
| KOs jugador asistido                                       |                1 |              2 |
| Caídas jugador                                             |                9 |              8 |
| KOs bots                                                   |        3 / 6 / 4 |      3 / 9 / 7 |
| Caídas bots                                                |        8 / 3 / 4 |     11 / 7 / 6 |
| Caídas totales                                             |               24 |             32 |
| Caídas con atacante acreditado                             |               14 |             21 |
| Tiempo jugador sin movimiento controlable*                 |          55,04 s |        53,65 s |
| Jugador derribado/recuperándose                            |          17,36 s |        13,50 s |
| Mayor episodio seguido de derribo/recuperación del jugador |           5,12 s |         2,42 s |
| Tiempo cerca de un rival a menos de 6 m y altura similar   |          54,72 s |        72,68 s |
| Peos efectivos, todos los participantes                    |               32 |             62 |
| Mojones aéreos observados                                  |         1 de bot |              0 |

\* Incluye respawn, agarre, derribo/recuperación y stun. Los 53,65 s no son una medición de bug ni solo de stun: 24,15 s corresponden a respawn, 11,45 s a agarres y 13,50 s a derribo/recuperación. La muestra no es de cada tick; episodios pueden variar unas décimas. El estado unstable no bloquea movimiento por sí mismo.

Usos efectivos del jugador: 11 chorros, 6 vómitos, 25 peos y ninguna caca. Los totales de cooldown/usos son autoritativos; el muestreo puede perder eventos visuales breves. Los bots usaron las cuatro habilidades terrestres y peo; hubo más actividad en el centro y más combate cerca de los agujeros.

## Qué quedó confirmado

- **Centro libre y visible.** Captura inicial y raycasts de regresión confirman ausencia de bloques/colliders centrales; las antiguas caras ya no permiten agarrarse al aire. Todos los nodos de navegación están a nivel del suelo.
- **Recuperación del jugador más corta en esta ejecución.** Los episodios largos revisados quedaron en ~2,4 s frente a ~5,1 s anteriores. No implica que desaparezcan cadenas de golpes: Bot 1 tuvo un episodio de 5,25 s.
- **HUD reducido más claro.** A ~45 s el jugador está colgado y aparece «Colgado · aguanta para poder subir». Las habilidades muestran «NO DISPONIBLE». A ~120 s aparece stun y bloqueo en vez de indicar una habilidad utilizable.
- **Órbita conservada.** Se gira manualmente ~1 rad a 88,17 s. En todas las muestras posteriores el yaw queda en 5,2831853, atravesando generaciones 3–8. Ya no se reinicia el ángulo por respawn.
- **Agarres/subidas reales.** Tres comandos de subida se ejecutaron en bordes/huecos del nuevo mapa; no dependieron de los cubos retirados.
- **Giro al retroceder y combate con ruta.** Las nuevas regresiones de simulación pasan: el torso gira contra un apuntado antiguo fuera de ataque y la IA conserva habilidades mientras sigue un waypoint, incluido meao a 5 m.

## Problemas y dudas que siguen

### 1. Más exposición, más caídas

El centro abierto deja ver rivales y permite combatir desde más direcciones. Hubo más tiempo cerca de enemigos y 32 caídas frente a 24. Puede ser una mejora de ritmo, pero no equivale a menor frustración. El jugador cayó menos; los bots cayeron más. El piloto automático y los cambios de IA influyen.

### 2. Dirección del dash todavía merece revisión

El dash usa el yaw físico actual del torso. La IA y el piloto estiman seguridad hacia el objetivo/ruta; esos rumbos pueden diferir mientras el cuerpo gira. Al proyectar tres metros desde los eventos reales de dash cerca del suelo, **cinco del jugador y dos de Bot 2** apuntaban a algún tramo sin suelo. Esto no demuestra que todos terminaran en caída ni que la IA hubiera aceptado exactamente esa dirección, pero confirma la necesidad de alinear la comprobación y el impulso.

No se cambió esta regla durante ni después de la grabación. Prioridad propuesta: dirección solicitada/intención de dash coherente con su comprobación de suelo; mantener el impulso físico.

### 3. Cadenas de derribo aún existen

El episodio de Bot 1 entre ~165,6 y 170,8 s contiene dos activaciones de trampa y desplazamiento rápido, seguido de caída. No es el mismo síntoma de quedar levantándose contra la antigua pared central. Antes de recortar más la recuperación, conviene separar cadenas de ataques efectivos de fallos del mecanismo de levantarse.

### 4. R no quedó validada en combate real

No hubo mojones aéreos y el piloto solicitó seis saltos de ataque. No se concluye que R esté desconectada: sus pruebas de contacto, rebote y ataque a colgado pasan. La alineación con rivales móviles y el control asistido limitan esta observación.

La revisión de código apunta a una decisión bot poco consistente: comienza a orbitar/separarse más lejos que la distancia exigida para saltar sobre cabeza; tampoco considera el cooldown individual al elegir ese salto. Prioridad propuesta: táctica de aproximación de bots y una prueba humana de R antes de cambiar potencia/radio.

### 5. El gas sigue siendo una cuestión de legibilidad

La captura ~120 s muestra una nube grande, varios jugadores y un borde a la vez. Los efectos están presentes y el centro es más legible que con bloques, pero el gas puede ocultar suelo desde detrás. No se atribuye ninguna caída concreta al humo ni se cambió su aspecto en esta sesión.

## Estabilidad y rendimiento

Cero errores de ejecución. Permanecen avisos de readback asociados a capturas; ya no aparece la advertencia anterior de PCFSoftShadowMap. Entorno **ANGLE/SwiftShader por software**, con grabación activa: FPS mediano ~32,9 y percentil 10 ~23,2. La sesión anterior observó ~28,1/21,3, pero no se presenta esto como mejora garantizada ni medición de la GPU del usuario. La simulación completó el tiempo previsto. Suites de navegador y simulación se ejecutaron fuera de la partida para no competir con la grabación.

## Validación técnica

98 pruebas Vitest correctas, incluyendo huecos sin suelo, centro atravesable, ausencia de agarres fantasma, grafo válido, navegación física al centro, barra a nivel de suelo, hielo/trampolín, agarres/ataques en borde exterior, giro del torso y decisiones bot con rango vigente. Se adaptaron las pruebas de plataformas retiradas a geometría existente; no se conservan plataformas invisibles para hacerlas pasar.

La primera pasada de navegador dio 13/15. Una regresión real del formulario debug impedía aplicar el valor de recuperación 0,65 por un step HTML de 0,1: se corrigió a 0,05 y el caso de aplicación/presets pasó al repetirlo. El caso de caída interior también necesitó una ruta de teclado acorde al corredor ensanchado y un ajuste de pulsos para no cruzar el hueco por fuera; su estado final se registra en H4_VALIDATION.md. No se repitió la partida de tres minutos después de estas comprobaciones.

H4 permanece pendiente de playtest humano y aceptación. No se inicia H5 ni se publican cambios.

## Evidencia local

En `test-results/playtest-open-center-3min/`, ignorado por Git:

- `partida-centro-abierto-3min.webm`: grabación completa, ~183 s incluyendo carga/cierre.
- `telemetry.json`, `summary.json`: datos y métricas derivadas.
- `run.mjs`, `analyze.py`: protocolo reproducible con lectores de desarrollo.
- `frame-000.png`: centro abierto y barra apoyada.
- `frame-045.png`: HUD de agarre visible con H.
- `frame-090.png`: respawn con órbita modificada.
- `frame-120.png`: combate de varios cuerpos y gas junto a hueco.
- `final.png`: resultado pausado.

La primera grabación se conserva en `test-results/playtest-3min/partida-3min.webm`. Los directorios de salida de Playwright se separaron para no borrarlas.
