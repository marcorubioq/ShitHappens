# Estabilidad en rampas, objetivos de bots y HUD inicial

## Encargo

Usuario informa que humanos/bots se derriban automaticamente en rampas y pide corregirlo conservando resbalones por caca. Autoriza bots atentos a mercancia/portador y rutas alternativas al colisionar. HUD auxiliar siempre oculto al comenzar. No autoriza una nueva partida larga ni entregas/robo/doradas.

## Diagnostico y solucion fisica

Antes: 6 de24 recorridos aislados (12 rampas x2 sentidos) causaban derribo sin ataques. Fallaban las subidas de estaciones y dos subidas de recuperacion. El cuerpo conservaba torque de equilibrio plano sobre contacto inclinado; al subir acumulaba inclinacion hasta el umbral de derribo.

CharacterSimulation guarda la normal del apoyo real detectado por sus rayos. En pendientes mayores a ~11.5 grados (normal.y<0.98), durante control normal y sin prioridad de impacto, multiplica rigidez y torque maximo de equilibrio por slopeBalance=2 y amortiguacion por sqrt(2). No transforma/teletransporta el cuerpo, no asigna velocidad y no agrega un suelo invisible ni barandas. No cambia gravedad/salto ni geometria. En derribo, recuperacion, aire, deslizamiento por caca o impacto activo no aplica esta ayuda de control.

slopeBalance se valida1-3, expuesto F2 > Apoyo en pendientes; presets version1 anteriores completan default2. Prueba real de CombatSystem en una rampa confirma que pisar trampa sigue disparando trap-trigger, derribo y deslizamiento horizontal.

## Bots y navegacion

loot-goal.ts usa snapshots presentes. SeekLoot prioriza libre/caida; ChaseCarrier persigue al portador; CarryLoot busca espacio seguro en patio y evita amenazas. Sin entregas ni robos. Conserva reaccion, ritmo de decisiones, inputs, cooldowns y fisicas del jugador. Combate cercano defensivo, sin chorro lejano que frene innecesariamente el viaje a la mercancia.

factoryCanTraverse valida tramos y margen de capsula, alturas y coberturas. La busqueda del nodo mas cercano exige conexion accesible para no elegir uno al otro lado de una pared. arenaRoute devuelve ruta vacia si no existe conexion, en lugar de devolver solo un destino inalcanzable.

FactoryNavigator mantiene memoria independiente por bot: falta de avance menor0.3m en0.9s hacia objetivo lejano bloquea temporalmente la conexion intentada durante3s y recalcula por otro camino. Pausas largas/derribo reinician ventana de progreso; respawn y reset limpian memoria. Nunca mueve cuerpos directamente. Debug F2 muestra objetivo Caca normal y contador de rerutas. Tuning centralizado en LOOT_BOT_TUNING, sin nuevas dependencias.

## HUD

LabController incrementa hudRevision al reemplazar mundo, reiniciar, cambiar ronda y revancha. App restablece hidden=true; menu/cambio de ronda tambien limpian marcador. H permite mostrar auxiliares. No depende de recordar preferencia visible anterior. Skills/reticula/reloj/objetivo esencial se conservan segun politica existente. Barra de vomito se oculta durante estados bloqueados/respawn. Regla permanente registrada en AGENTS.md y START_HERE.md.

## Evidencia

- Baseline: test-results/ramp-before.txt,18/24 recorridos sin derribo,6 fallos reproducidos.
- Despues:24/24 recorridos sin derribo automatico, mas trampa real en rampa todavia derriba/desliza.
- Tres tests de objetivo/rutas: prioriza mercancia y portador; rodea cobertura real y cambia camino tras falta de avance; tres bots alcanzan/recogen normal a5.783s en simulacion corta. Esta prueba tiene humano inmovil y no es repeticion/comparativa directa de la partida anterior de180s.
- Suite global:173 assertions aprobadas en34 archivos; ejecucion no limpia por ECONNRESET asincrono del test existente signaling-server, incidencia preexistente que no se modifica ni suprime. Log test-results/ramp-bots-unit-full.txt.
- Lint/typecheck/build correctos, aviso de bundle grande preexistente. Navegador:8/8 pruebas dirigidas aprobadas (HUD inicial/reinicio, camara normal/fallback/foco, carga de vomito, recogida/transporte y seleccion de mapa). Evidencia en test-results/ramp-bots-browser-final.

No se repite la partida de3min. No hay nuevo video ni ZIP. Revisar sensacion humana y combate en rampas antes de afirmar balance definitivo.
