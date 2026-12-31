# IA del greybox L1

Se reutiliza BotBrain: Chase/Orbit/AvoidEdge/Recover/Idle/Respawning y los mismos PlayerInput y habilidades del humano. No hay SeekLoot ni estrategia de entrega implementados.

factory-navigation.ts genera nodos por altura de superficie, comprueba margen de capsula y muestrea aristas; reutiliza arenaRoute/arenaSteer con el mapa como parametro. No mezclar pisos superpuestos. LocalGameSession consulta suelo, altura y bordes del mapa seleccionado. Ningun bot cambia su posicion directamente. Respawn conserva evaluacion de separacion y trampas.

Los perfiles recolector/agresivo/oportunista/interceptor, robo e intercepcion quedan para L7. L1 comprueba conectividad y un smoke de 5 s simulados con tres bots; no equivale a una partida humana ni valida estrategia del modo futuro.

## L2 - compatibilidad basica

Sin cambiar objetivos de combate, LocalGameSession puede anadir interactPressed al PlayerInput de un bot que ya esta dentro del alcance valido de una caca libre. Esto usa las mismas validaciones que F humano, incluyendo stun y proteccion del antiguo portador. No hay conocimiento de eventos futuros, teletransporte ni privilegio de robo. No afirmar todavia que los bots busquen o entreguen mercancias: esa estrategia sigue pendiente.

## Ajuste autorizado tras el playtest

SeekLoot busca normal libre/caida; ChaseCarrier prioriza portador; CarryLoot busca espacio seguro y evade amenaza cercana. No usa inodoros ni roba. Sigue BotBrain con cola de reaccion e inputs normales. Combate defensivo cercano al ir por mercancia, en lugar de frenar con un chorro lejano. Objetivo/contador de rerutas visibles en F2.

FactoryNavigator por bot mide progreso, evita temporalmente conexion obstruida y recalcula. LOOT_BOT_TUNING centraliza: defensiveRange2.4m, evasionRange3.5m, safeCarryRadius2.5m, stuckSeconds0.9s, minimumProgress0.3m, avoidSeconds3s. Datos compartidos de mapa validan margen/suelo/coberturas y nodo alcanzable; no teletransporta. Reset/respawn limpian memoria.

Prueba corta con3bots recoge a5.783s, no comparable directamente con humano asistido del playtest previo ni prueba de balance. El desarrollo completo de perfiles/entregas/robo continua pendiente.
