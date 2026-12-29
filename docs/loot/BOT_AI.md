# IA del greybox L1

Se reutiliza BotBrain: Chase/Orbit/AvoidEdge/Recover/Idle/Respawning y los mismos PlayerInput y habilidades del humano. No hay SeekLoot ni estrategia de entrega implementados.

factory-navigation.ts genera nodos por altura de superficie, comprueba margen de capsula y muestrea aristas; reutiliza arenaRoute/arenaSteer con el mapa como parametro. No mezclar pisos superpuestos. LocalGameSession consulta suelo, altura y bordes del mapa seleccionado. Ningun bot cambia su posicion directamente. Respawn conserva evaluacion de separacion y trampas.

Los perfiles recolector/agresivo/oportunista/interceptor, robo e intercepcion quedan para L7. L1 comprueba conectividad y un smoke de 5 s simulados con tres bots; no equivale a una partida humana ni valida estrategia del modo futuro.
