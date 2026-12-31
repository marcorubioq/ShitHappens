# Partida de prueba H4: tres minutos contra tres bots

## Resultado y método

La sesión completó **180,75 s de simulación** en **180,74 s de reloj**, sin errores de JavaScript/WebGL que detuvieran el juego. El estado final quedó pausado para captura. No se modificaron física, balance, cámara, IA ni controles durante la prueba.

Fue una **partida automatizada en Chromium**, con teclado y ratón reales de Playwright, ocho direcciones de movimiento y apoyo de rutas para buscar rivales. No es un playtest humano ni permite concluir satisfacción, dificultad o equilibrio a partir del marcador. Se inyectaron únicamente lectores de snapshot/cámara en las respuestas del servidor de desarrollo; no se escribieron posiciones, velocidades, cooldowns ni resultados de la simulación. Dos agentes revisaron el código en paralelo sin editarlo.

Protocolo: 0–30 s búsqueda/chorro; 30–60 s vómito; 60–90 s R armada y saltos; 90–120 s acceso a alturas/agarre; 120–150 s combate mixto; 150–180 s R armada contra rivales. Shift se utilizó cuando el controlador estimaba suelo seguro por delante. La estimación no garantiza una trayectoria sin huecos y los giros estaban cuantizados: parte de las caídas se puede atribuir al piloto automático. H ocultó la UI desde el segundo 12 hasta el final; las decisiones del piloto podían leer el estado aunque el aviso estuviera oculto.

Se guardaron 589 muestras, vídeo completo y capturas periódicas. Los tiempos de estados son aproximaciones ponderadas entre muestras (~0,3 s), no instrumentación de cada tick.

| Participante     | KOs | Caídas | Tiempo sin control de movimiento* | Mayor episodio derribo/recuperación |
| ---------------- | --: | -----: | --------------------------------: | ----------------------------------: |
| Jugador asistido |   1 |      9 |                            55,0 s |                              5,12 s |
| Bot 1            |   3 |      8 |                            54,7 s |                              5,74 s |
| Bot 2            |   6 |      3 |                            42,5 s |                              4,73 s |
| Bot 3            |   4 |      4 |                            49,7 s |                              4,03 s |

\* Incluye derribo, recuperación, stun, agarre y respawn; **no significa 55 segundos de bug o stun**. Para el jugador: 27,45 s reapareciendo, 17,36 s derribado/recuperándose y 9,47 s colgado; el resto corresponde a stun en otros estados. El estado «unstable» no bloquea por sí mismo el movimiento.

Hubo **24 caídas**, 14 con atacante acreditado y 10 sin crédito. El humano usó 7 chorros, 5 vómitos y 17 peos efectivos. Se observó un mojón aéreo, de Bot 3 sobre Bot 2 hacia 109,9 s. El jugador realizó 12 solicitudes de salto de ataque y no acertó ningún mojón: esto limita cualquier conclusión sobre facilidad de uso o potencia de R.

## Problemas observados y prioridad

### 1. Recuperación y HUD comunican cosas distintas — alta

Entre **77,84 y 82,96 s** el jugador alternó derribo y recuperación cerca de una pared/borde, sin stun activo en las muestras revisadas. Recuperó el control después de unos cinco segundos. A **120 s** está tumbado, pero el HUD con R muestra «Mojón armado · cae sobre una cabeza» y las habilidades parecen listas.

Esto puede percibirse como teclas que no responden: terminar el contador de stun no implica poder moverse. [CharacterSimulation](../packages/simulation/src/characters/character-simulation.ts) bloquea control en downed/recovering; exige apoyo, baja velocidad, tiempo y orientación para salir. [CombatHud](../apps/client/src/ui/CombatHud.tsx) prioriza stun/selección y no explica derribo/recuperación.

**Recomendación:** indicar dentro del HUD de skills «derribado», «levantándose» o «colgado», incluso con H. Revisar después una recuperación más consistente junto a paredes; no recortar todos los impulsos por este síntoma.

### 2. El respawn desorienta y, con H, oculta la explicación — alta

A **45 y 135 s** el jugador está reapareciendo. La cámara muestra principalmente la plataforma central y no se ve al personaje; el HUD aún muestra habilidad seleccionada/lista. Las capturas pueden parecer una desaparición o una cámara metida en el suelo, aunque la telemetría confirma respawn.

[Scene](../apps/client/src/rendering/scene.ts) sigue el centro durante respawn y [main](../apps/client/src/main.tsx) reinicia cámara al cambiar generación. El código también restablece yaw; **la pérdida de una órbita manual no se midió en esta sesión**, que mantuvo el ángulo inicial.

**Recomendación:** conservar orientación y una transición clara entre caída y pad de respawn; mantener una señal mínima «reapareciendo» dentro del HUD reducido.

### 3. Corredores estrechos concentran golpes, caídas y recuperación — media/alta

Se observa lucha junto al agujero y pared a **120 s**, y un episodio prolongado de recuperación en el lateral a **78–83 s**. La geometría deja **1 m** entre la plataforma central (X=5) y el hueco (X=6), para una cápsula de **0,6 m** de diámetro y frenado previo medido de ~0,8 m.

Las 24 caídas muestran mucha actividad de borde, pero no prueban por sí solas que el mapa sea injusto: el control automatizado y sus dashes contribuyen.

**Recomendación:** ensayar algo más de margen en los pasos laterales o reducir fricción visual del acceso; conservar agujeros y peso. Comparar en otra sesión antes de cambiar todo el mapa.

### 4. Agarre funcional, información insuficiente con UI reducida — media

El humano se colgó tres veces durante ~3,1–3,2 s y ejecutó las tres subidas. Quedó apoyado en la altura intermedia durante ~9,5 s. La mecánica física funcionó. Sin embargo, H oculta `.ledge-hint`, incluida la instrucción de Espacio cuando se habilita. El piloto pudo leer `grip.ready`; un jugador solo ve la pantalla.

**Recomendación:** trasladar el aviso de subir al HUD de skills cuando está oculto el resto. Se respeta la decisión de esperar tres segundos y no se propone añadir cuenta atrás.

### 5. IA con reglas tácticas desactualizadas — confirmado por código, alcance no cuantificado en el match

Los bots sí pelearon: todos usaron las cuatro habilidades y sumaron 13 KOs. No estuvieron permanentemente pasivos. No obstante:

- [BotBrain](../packages/simulation/src/bots/bot-brain.ts) devuelve pronto al seguir un waypoint; omite la rama posterior que decide habilidades y evitación. La partida no cuantificó exactamente cuánto tiempo perdieron por este motivo.
- Sigue decidiendo usar meao a menos de **4 m**, aunque combate admite **6 m**.
- Solo pide saltos de navegación elevada; el mojón observado fue incidental, no evidencia de una IA que busque caer sobre cabezas.
- Ningún participante quedó apoyado en la cima. Solo humano y Bot 3 tuvieron tiempo apoyados en altura intermedia. La sesión no valida todavía el uso táctico de toda la verticalidad.

**Recomendación:** compatibilizar navegación y combate y actualizar decisiones con rangos vigentes antes de aumentar agresividad o daño.

### 6. R necesita otra prueba de uso; aún no hay base para nerfearla

R se mantuvo seleccionada y hubo saltos de ataque, pero el jugador no acertó. Los rivales móviles y el control de ocho direcciones dificultan interpretar el resultado. Un bot sí activó el mojón, por lo que la mecánica no está globalmente desconectada.

**Recomendación:** una prueba humana corta de alineación y una señal discreta de cabeza válida antes de cambiar radio, cooldown o rebote. La potencia del segundo salto dirigible no quedó evaluada en esta sesión del lado humano.

## Riesgos de código pendientes de reproducción dirigida

- Rebote → Shift usa `applyImpact` y cancela `rebounding/jumping`: puede hacer perder de golpe el control aéreo mejorado. No se ensayó ese combo con un rebote humano exitoso.
- R automática tiene prioridad sobre Shift si coinciden en el mismo tick. No se confirmó una pulsación perdida en la partida.
- El gas puede tapar obstáculos desde la cámara trasera. Se ve emisión durante la sesión; no se midió oclusión ni se afirma que haya causado una caída.
- Mover el cursor mantiene el apuntado prevaleciendo sobre el giro de movimiento. Falta una retícula que lo explique; la evaluación de precisión con ratón humano sigue pendiente.

## Estabilidad y rendimiento

No hubo crash ni errores de ejecución registrados. Hubo advertencia de Three.js sobre PCFSoftShadowMap sustituido por PCFShadowMap y mensajes de lectura de píxeles asociados a capturas. Se usó **ANGLE/SwiftShader por software**, con vídeo y screenshots; FPS observado mediano ~28,1, percentil 10 ~21,3. **No representa el rendimiento en la GPU del usuario ni valida el objetivo de 60 FPS.** No se lanzaron suites pesadas simultáneamente.

## Siguiente pasada propuesta

1. Señales de estado en el HUD reducido y transición de respawn/cámara.
2. Recuperación junto a paredes y márgenes de los pasillos, cada uno por separado.
3. IA capaz de combatir mientras navega, rango de meao actualizado y otra partida comparable.
4. Playtest humano de R y rebote→Shift para valorar legibilidad y dirección.

No se implementó ninguna de estas propuestas. H4 continúa pendiente de aceptación humana; no se inicia H5.

## Evidencia local

Artefactos ignorados por Git en `test-results/playtest-3min/`:

- `partida-3min.webm`: grabación completa (incluye carga inicial y cierre).
- `telemetry.json`: snapshots reducidos, errores, comandos y metadatos.
- `summary.json`: métricas y episodios derivados.
- `run.mjs` y `analyze.py`: protocolo y análisis reproducibles; lectores de diagnóstico de desarrollo, sin cambios de reglas.
- `frame-030.png`: vómito y golpe cerca del borde.
- `frame-045.png`, `frame-135.png`: vista durante respawn con UI reducida.
- `frame-105.png`: altura intermedia alcanzada.
- `frame-120.png`: jugador derribado con HUD de R listo.
- `hanging-094.png`, `recovery-080.png`: fotogramas del vídeo para revisión.
- `final.png`: resultado completo al pausar.
