# SHIT HAPPENS

## GAME DESIGN DOCUMENT — EL BOTÍN V1.0

---

# 01. ROL Y OBJETIVO

Actúa como desarrollador senior de videojuegos, Game Designer, Level Designer y especialista en físicas, inteligencia artificial y arquitectura de software.

Desarrollaremos un nuevo modo de juego para Shit Happens llamado «El Botín».

Shit Happens es un juego de arena competitivo con físicas caricaturescas, combate cuerpo a cuerpo, empujones y habilidades escatológicas:

- Orine.
- Vómito.
- Caca.
- Peo.
- Derribos.
- KO.
- Agarre de bordes.
- Recuperación de caídas.

El nuevo modo debe aprovechar las mecánicas existentes sin reemplazarlas ni modificar innecesariamente su funcionamiento.

Referencias conceptuales:

- Fall Guys.
- Party Animals.
- Gang Beasts.
- Modos de captura, transporte e interceptación de objetos.

El objetivo es conseguir una experiencia caótica, competitiva, intuitiva y divertida, donde el posicionamiento y el uso inteligente de las físicas sean más importantes que acumular eliminaciones.

---

# 02. AUDITORÍA INICIAL DEL PROYECTO

Antes de escribir código, inspeccionar completamente el repositorio.

Identificar:

- Arquitectura general.
- Motor de renderizado.
- Motor de físicas.
- Game loop.
- Sistema de personajes.
- Controladores de movimiento.
- Sistema de inputs.
- Cámara.
- Colisiones.
- Habilidades.
- Derribos.
- Sistema de KO.
- Agarre de bordes.
- Respawn.
- Inteligencia artificial.
- Navegación de bots.
- Sistema de rondas.
- Marcador.
- Interfaz.
- Gestión de mapas.
- Sistema de eventos.
- Configuración y herramientas de debug.

Generar un documento AUDIT.md que describa el estado actual y las dependencias del nuevo modo.

No asumir nombres de archivos, clases o tecnologías sin verificar el repositorio.

No duplicar sistemas que ya existen.

Adaptar la nomenclatura propuesta en este documento a las convenciones reales del proyecto.

---

# 03. RESTRICCIONES GENERALES

- Mantener todos los modos actuales funcionales.
- Crear El Botín como un modo independiente.
- Reutilizar los sistemas existentes.
- Mantener compatibilidad con jugadores y bots.
- Mantener funcionamiento local sin conexión.
- No implementar todavía multiplayer online.
- No implementar crossplay.
- No añadir dependencias innecesarias.
- No rehacer el motor de físicas.
- No modificar las habilidades existentes sin una razón documentada.
- Utilizar parámetros configurables.
- Evitar valores hardcodeados dispersos.
- Implementar por fases independientes.
- Mantener commits pequeños y descriptivos.
- Ejecutar pruebas después de cada fase.
- Priorizar jugabilidad antes que estética.
- No avanzar de fase sin cumplir los criterios de aceptación correspondientes.

---

# 04. CONCEPTO DEL MODO EL BOTÍN

Modo competitivo todos contra todos.

Los jugadores deben recoger pequeñas cacas antropomórficas distribuidas por la arena y transportarlas hasta inodoros de entrega.

Las cacas tienen ojos, boca, personalidad y expresiones caricaturescas.

Los jugadores pueden:

- Recoger cacas libres.
- Transportarlas.
- Robarlas directamente a otros jugadores.
- Derribar al portador.
- Recuperar mercancías que hayan salido despedidas.
- Interceptar rivales.
- Defenderse utilizando las habilidades existentes.
- Entregar mercancías.
- Conseguir puntos mediante KO.

La regla fundamental es que entregar mercancía sea considerablemente más rentable que dedicarse exclusivamente a eliminar rivales.

---

# 05. CONFIGURACIÓN DE PARTIDA

Configuración inicial para playtesting:

- Jugadores totales: 4.
- Configuración habitual: 1 jugador humano y 3 bots.
- Rondas: 3.
- Duración por ronda: 90 segundos.
- Preparación inicial: 3 segundos.
- Descanso entre rondas: 5 segundos.
- Tiempo de respawn tras KO: 3 segundos.
- Puntuación acumulativa entre rondas.
- Sin eliminación permanente durante la partida.

Todos los valores deben ser configurables.

El ganador es quien acumule más puntos al finalizar las tres rondas.

---

# 06. PUNTUACIÓN

| Acción                  | Puntos |
| ----------------------- | -----: |
| Entregar caca normal    |      5 |
| Entregar caca dorada    |     15 |
| KO válido               |      1 |
| Recoger mercancía       |      0 |
| Robar mercancía         |      0 |
| Golpear portador        |      0 |
| Derribar portador       |      0 |
| Caída accidental propia |      0 |

No otorgar puntos duplicados por un mismo evento.

Mantener estadísticas independientes de:

- Entregas normales.
- Entregas doradas.
- Robos exitosos.
- Derribos.
- KO.
- Tiempo de posesión.
- Mercancías perdidas.

Desempate:

1. Mayor puntuación total.
2. Mayor cantidad total de entregas.
3. Si persiste el empate, declarar empate en el prototipo.

Dejar muerte súbita como ampliación futura.

---

# 07. TIPOS DE MERCANCÍA

## 7.1. Caca normal

Diseño:

- Silueta clásica de caca caricaturesca.
- Color marrón.
- Ojos grandes.
- Pupilas visibles.
- Boca expresiva.
- Geometría redondeada.
- Material sencillo.
- Animaciones faciales.

Valor: 5 puntos.

Comportamiento:

- Puede recogerse.
- Puede transportarse.
- Puede robarse.
- Puede caer.
- Puede recibir impulsos físicos.
- Puede entregarse en cualquiera de los dos inodoros.

## 7.2. Caca dorada

Utilizar inicialmente la misma geometría base.

Diferencias visuales:

- Material dorado.
- Brillo.
- Partículas.
- Contorno identificable.
- Sonido especial.
- Indicador visible sobre la mercancía.

Valor: 15 puntos.

Comportamiento:

- Mismas físicas que una caca normal.
- Mismo sistema de recogida.
- Mismo sistema de robo.
- Mismo sistema de transporte.
- Solo puede entregarse en el inodoro asignado al aparecer.

No otorgar habilidades especiales al portador.

No modificar su velocidad.

No modificar su resistencia al derribo.

La diferencia fundamental es su valor estratégico.

---

# 08. SISTEMA DE SPAWN DE MERCANCÍAS

Implementar un LootSpawnManager o equivalente adaptado a la arquitectura existente.

Configuración inicial:

- Cacas normales al comenzar la ronda: 2.
- Máximo de normales activas: 2.
- Máximo de doradas activas: 1.
- Reposición de normales: 3 segundos.
- Primera oportunidad de dorada: segundo 25.
- Intervalo de aparición dorada: 30 segundos.
- Aviso previo de aparición: 2 segundos.
- Máximo de mercancías simultáneas: 3.

Las cacas transportadas por jugadores cuentan como mercancías activas.

Las mercancías pendientes de aparecer deben reservar su cupo correspondiente.

## 8.1. Puntos de aparición

Definir cinco puntos manuales dentro de la plataforma central:

- S1: centro.
- S2: noroeste.
- S3: noreste.
- S4: suroeste.
- S5: sureste.

Los puntos deben ser accesibles desde diferentes direcciones.

No colocar puntos sobre:

- Trampas activas.
- Puentes retráctiles.
- Bordes peligrosos.
- Estaciones de entrega.
- Bloques sólidos.
- Superficies inaccesibles.

## 8.2. Selección de spawn

Evaluar:

- Disponibilidad del punto.
- Distancia respecto a personajes.
- Distancia respecto a otras mercancías.
- Accesibilidad.
- Seguridad física.
- Distancia hasta las entregas.
- Último punto utilizado.

Priorizar puntos válidos con una selección ponderada semialeatoria.

Evitar favorecer sistemáticamente al mismo jugador.

No utilizar exclusivamente el centro.

Si todos los puntos están temporalmente bloqueados, esperar y volver a comprobarlos.

No generar mercancías dentro de personajes.

## 8.3. Aviso de aparición

Secuencia:

1. Seleccionar y reservar el punto.
2. Mostrar círculo de aviso.
3. Reproducir sonido.
4. Mostrar partículas o haz de luz.
5. Esperar 2 segundos.
6. Validar nuevamente la posición.
7. Generar la mercancía.

Si el punto deja de ser válido, retrasar o reasignar el spawn mediante una nueva advertencia visual.

Los jugadores deben poder anticipar dónde aparecerá la mercancía.

## 8.4. Caca dorada

Oportunidades iniciales de aparición:

- Segundo 25.
- Segundo 55.
- Segundo 85.

Si todavía existe una caca dorada activa, omitir esa oportunidad.

No acumular apariciones pendientes de doradas.

El temporizador de aparición se reinicia en cada ronda.

No eliminar una dorada existente para generar otra.

No cambiar su destino mientras exista.

---

# 09. MÁQUINA DE ESTADOS DE MERCANCÍAS

Cada mercancía debe poseer una identidad única y una máquina de estados independiente.

Estados sugeridos:

- SPAWN_PENDING
- SPAWNING
- AVAILABLE
- CARRIED
- CONTESTED
- DROPPED
- DELIVERED
- RECOVERY_PENDING
- DESPAWNED

Datos mínimos:

- ID único.
- Tipo de mercancía.
- Valor.
- Estado actual.
- Portador actual.
- Último portador.
- Destino asignado.
- Posición.
- Velocidad física.
- Tiempo de creación.
- Tiempo desde última transición.
- Protección de recogida.
- Protección de robo.
- ID de ronda.

Reglas:

- Una mercancía nunca puede tener dos propietarios.
- Un jugador nunca puede transportar dos mercancías.
- Una mercancía entregada no puede volver a recogerse.
- Los cambios de propietario deben ser atómicos.
- Las transiciones deben validarse antes de ejecutarse.
- La representación visual no debe ser la fuente principal del estado lógico.

Preparar la arquitectura para una futura simulación autoritativa, sin implementar networking todavía.

---

# 10. RECOGIDA DE MERCANCÍAS

Utilizar una acción de interacción contextual.

Cuando un jugador está suficientemente cerca de una mercancía disponible y no transporta otra, puede recogerla.

Probar también recogida automática como opción configurable.

Condiciones:

- Jugador activo.
- Jugador no eliminado.
- Jugador no derribado.
- Jugador no colgado.
- Manos libres.
- Mercancía disponible.
- Distancia válida.

Si dos jugadores intentan recoger simultáneamente la misma mercancía, resolver el evento una sola vez mediante el orden de simulación y una política determinista documentada.

No duplicar mercancías.

Mostrar feedback de recogida:

- Sonido.
- Animación.
- Cambio de expresión facial.
- Indicador de portador.

---

# 11. TRANSPORTE

Cada jugador puede transportar una única caca.

La mercancía se representa sobre la cabeza del personaje, sostenida con ambas manos, siguiendo la referencia artística.

Requisitos:

- Posición de transporte configurable.
- Sistema de anclaje al personaje.
- Mantener estabilidad visual.
- Permitir pequeñas oscilaciones secundarias.
- No generar fuerzas físicas indeseadas mientras está transportada.
- No modificar el centro de masa del personaje accidentalmente.
- Desactivar las colisiones de la mercancía con su propio portador.
- Mantener detección de robo.

El portador conserva:

- Movimiento.
- Velocidad.
- Salto.
- Empujones.
- Habilidades existentes.

Si una animación de habilidad entra en conflicto con la postura de transporte, adaptar la representación visual sin impedir el funcionamiento de la habilidad.

No introducir penalizaciones de velocidad durante la primera versión.

---

# 12. ROBO DIRECTO DE MERCANCÍAS

Implementar un sistema de robo contextual.

Un jugador con las manos libres puede acercarse a otro que transporte mercancía e intentar arrebatársela.

## 12.1. Inicio

Condiciones:

- Atacante activo.
- Atacante sin mercancía.
- Objetivo con mercancía.
- Ambos jugadores en estados válidos.
- Distancia dentro del alcance.
- Sin obstáculos sólidos bloqueando la interacción.
- Sin protección de robo activa.

Al mantener pulsada la acción de interacción, comienza el intento.

## 12.2. Duración

Parámetros iniciales:

- Duración de robo: 0,8 segundos.
- Alcance: aproximadamente 1 H.
- Protección tras robo exitoso: 1 segundo.
- Cooldown tras intento fallido: 0,5 segundos.

H corresponde a la altura real del personaje.

Los valores deben ajustarse mediante playtesting.

## 12.3. Robo exitoso

Si el atacante mantiene las condiciones válidas durante toda la duración:

1. Cancelar posesión anterior.
2. Transferir la mercancía al atacante.
3. Actualizar el propietario.
4. Aplicar protección temporal.
5. Reproducir animación de arrebato.
6. Reproducir sonido.
7. Registrar estadística de robo.
8. Actualizar interfaz e IA.

El robo no otorga puntos directamente.

## 12.4. Cancelación

Cancelar cuando:

- El atacante se aleja.
- El portador escapa del alcance.
- El atacante suelta el botón.
- Un obstáculo bloquea la interacción.
- El atacante queda derribado.
- El atacante recibe un impacto que provoca una interrupción válida.
- El portador pierde la mercancía.
- La mercancía se entrega.
- Termina la ronda.

El portador debe poder defenderse activamente.

No inmovilizar artificialmente a ambos jugadores.

No implementar minijuegos de pulsación repetitiva.

## 12.5. Múltiples atacantes

Si varios jugadores intentan robar la misma mercancía:

- Permitir múltiples intentos válidos.
- Solo puede completarse una transferencia.
- El primer intento completado válidamente gana.
- Cancelar los demás intentos cuando cambia el propietario.

No permitir cadenas infinitas de robos instantáneos.

---

# 13. LIBERACIÓN POR IMPACTOS

Los ataques normales no deben provocar automáticamente la pérdida de mercancía.

La mercancía se libera cuando:

- El portador queda derribado.
- El portador recibe un KO.
- El portador queda colgado de un borde.
- El portador cae a una zona de muerte.
- El portador realiza una liberación voluntaria, si esta función se habilita posteriormente.

Cuando se libera:

- Recupera sus colisiones físicas.
- Recupera su simulación independiente.
- Recibe un impulso relacionado con el impacto.
- Puede rebotar.
- Puede rodar.
- Puede caer a niveles inferiores.
- Puede ser recuperada por otros jugadores.

Limitar velocidades y rebotes excesivos.

Aplicar protección de recogida al antiguo portador durante aproximadamente 0,5 segundos.

No impedir que otros jugadores puedan recogerla inmediatamente cuando resulte físicamente válido.

---

# 14. RECUPERACIÓN DE MERCANCÍAS

Implementar detección de:

- Caída fuera de límites.
- Posiciones inválidas.
- Penetración en geometría.
- Zonas inaccesibles.
- Bloqueos físicos permanentes.

Si una mercancía cae a una plataforma inferior accesible, debe permanecer allí.

No eliminar mercancías únicamente porque llevan tiempo en el suelo.

Si se confirma que una mercancía es inaccesible:

1. Desactivar recogida.
2. Cancelar interacciones pendientes.
3. Liberar cualquier propietario residual.
4. Eliminar su representación física.
5. Reservar su reposición.
6. Seleccionar un punto válido.
7. Generar advertencia de aparición.
8. Reaparecer conservando su tipo y destino, cuando corresponda.

Una caca dorada recuperada conserva su destino asignado.

---

# 15. ESTACIONES DE ENTREGA

Construir dos inodoros ubicados en extremos opuestos de la arena.

- Inodoro norte.
- Inodoro sur.

Cada estación contiene:

- Inodoro caricaturesco.
- Plataforma.
- Zona de entrega.
- Indicador visual.
- Animación.
- Feedback sonoro.

## 15.1. Entregas normales

Las cacas normales pueden entregarse en cualquiera de los dos inodoros.

## 15.2. Entregas doradas

Al aparecer una caca dorada:

- Asignar uno de los dos inodoros.
- Mostrar claramente el destino.
- Mantenerlo fijo hasta su entrega o fin de ronda.

Alternar preferentemente el destino entre doradas consecutivas para evitar patrones de concentración.

Los dos inodoros siguen aceptando cacas normales.

## 15.3. Validación

Una entrega será válida cuando:

- La ronda está activa.
- El personaje está en un estado válido.
- Transporta una mercancía válida.
- Está dentro de la zona de entrega.
- El destino acepta ese tipo de mercancía.
- La mercancía no ha sido entregada previamente.

La entrega se resuelve automáticamente al entrar en la zona válida.

No exigir una animación larga ni una acción adicional para puntuar.

## 15.4. Celebración

Después de entregar:

- Otorgar puntos inmediatamente.
- Reproducir descarga del inodoro.
- Animar la desaparición de la mercancía.
- Reproducir efecto de partículas.
- Mostrar puntuación obtenida.
- Liberar al portador.
- Programar reposición si corresponde.

La animación nunca debe otorgar puntos adicionales.

La celebración no debe detener la partida.

---

# 16. DISEÑO DE ARENA

Utilizar la imagen isométrica adjunta como referencia principal de geometría.

Nombre provisional:

LA FÁBRICA DE MIERDA

Temática:

Planta caricaturesca de procesamiento de residuos.

La arena debe ser compacta, interconectada y apta para cuatro jugadores.

No diseñar una pista lineal de obstáculos.

Elementos:

- Patio central octogonal.
- Dos estaciones de entrega.
- Dos corredores laterales exteriores.
- Dos atajos centrales.
- Cuatro sectores de caída.
- Bloques sólidos.
- Rampas.
- Barandas parciales.
- Bordes con agarre.
- Plataformas inferiores recuperables.
- Cinta transportadora.
- Puente retráctil.
- Brazo giratorio.
- Tubería de descarga.

La imagen es una referencia, no una obligación de copiar geometría físicamente incorrecta.

Corregir proporciones y conexiones cuando sea necesario para preservar la jugabilidad.

---

# 17. DIMENSIONES DEL GREYBOX

Utilizar H como unidad correspondiente a la altura del personaje.

Dimensiones orientativas:

| Elemento               | Dimensión   |
| ---------------------- | ----------- |
| Arena completa         | 30 H × 24 H |
| Patio central          | 10 H × 8 H  |
| Corredores exteriores  | 4–5 H       |
| Atajos centrales       | 2,5–3 H     |
| Estaciones de entrega  | 5 H × 4 H   |
| Bloques sólidos        | 2 H × 1 H   |
| Altura de bloques      | 0,8–1,2 H   |
| Desnivel de estaciones | 0,75 H      |
| Desnivel recuperable   | 1,5 H       |

Medir primero:

- Altura del personaje.
- Radio de colisión.
- Velocidad máxima.
- Aceleración.
- Frenado.
- Distancia máxima de salto.
- Altura máxima de salto.
- Alcance de habilidades.
- Fuerza de empujones.
- Distancia de recuperación de bordes.

Ajustar las dimensiones utilizando estas mediciones.

No copiar los valores de forma ciega.

La distancia entre obstáculos debe permitir combate y esquiva.

---

# 18. LÓGICA DE LAS RUTAS

## 18.1. Patio central

Zona principal de aparición de mercancías.

Debe permitir:

- Combate simultáneo.
- Disputa de varias mercancías.
- Cambio rápido de dirección.
- Acceso a los cuatro sectores principales.
- Interrupción de líneas de ataque.

No bloquear el centro con decoración.

## 18.2. Atajo norte

Conexión corta mediante cinta transportadora inversa.

Ventaja:

- Menor distancia.

Desventaja:

- Movimiento contrario.
- Mayor exposición a ataques.
- Menor espacio para esquivar.

## 18.3. Atajo sur

Conexión mediante puente retráctil.

Ventaja:

- Entrega rápida cuando está disponible.

Desventaja:

- Ventana temporal de paso.
- Riesgo de caída.
- Vulnerabilidad a empujones.

## 18.4. Ruta izquierda

Corredor exterior con obstáculos y brazo giratorio.

Debe permitir:

- Rodear el peligro.
- Cambiar de dirección.
- Interceptar por rutas alternativas.
- Utilizar el obstáculo contra rivales.

## 18.5. Ruta derecha

Corredor exterior con descarga de residuos.

Debe permitir:

- Esquivar.
- Cortar camino.
- Aprovechar fuerzas externas.
- Interrumpir persecuciones.

## 18.6. Conexiones

Las rutas deben formar bucles.

No crear corredores aislados.

Los jugadores deben poder cambiar de ruta durante una persecución.

Los interceptores deben poder adelantarse al portador sin necesidad de tener mayor velocidad.

---

# 19. OBSTÁCULOS DINÁMICOS

Cada obstáculo debe tener una función jugable.

No añadir peligros exclusivamente decorativos.

## 19.1. Cinta transportadora

- Movimiento constante.
- Fuerza equivalente inicialmente al 25 % de la velocidad del personaje.
- Flechas de dirección visibles.
- Afecta personajes y mercancías libres.
- Compatible con salto.
- No acumula velocidades artificialmente.

## 19.2. Puente retráctil

Estados:

- EXTENDED
- WARNING
- RETRACTING
- RETRACTED
- EXTENDING

Ciclo inicial:

- Extendido: 4 s.
- Advertencia: 1 s.
- Retracción: 0,5 s.
- Retraído: 2 s.
- Extensión: 0,5 s.

Debe poder anticiparse.

El salto normal no debe invalidar permanentemente el obstáculo.

## 19.3. Brazo giratorio

- Base cilíndrica.
- Tres brazos.
- Giro continuo.
- Velocidad configurable.
- Colisiones compatibles con el sistema actual.
- Impulsos controlados.
- Posibilidad de saltarlo o rodearlo.
- No provoca KO instantáneo.

## 19.4. Descarga de residuos

Estados:

- IDLE
- WARNING
- DISCHARGING
- COOLDOWN

Ciclo inicial:

- Reposo: 4 s.
- Advertencia: 1 s.
- Descarga: 2 s.
- Recuperación: 1 s.

Aplicar fuerza transversal.

Afectar jugadores y mercancías libres.

No simular líquidos reales.

Utilizar volúmenes de fuerza y VFX sencillos.

## 19.5. Bloques estáticos

Colocar bloques alternados.

Funciones:

- Cobertura.
- Esquiva.
- Interrupción de ataques.
- Cambios de dirección.
- Emboscadas.

No formar callejones cerrados.

## 19.6. Reglas comunes

Todos los obstáculos deben:

- Ser predecibles.
- Tener indicadores claros.
- Ser evitables.
- Poder utilizarse estratégicamente.
- Afectar de forma coherente a jugadores y bots.
- Tener parámetros configurables.
- Poder desactivarse individualmente para pruebas.

---

# 20. BORDES Y RECUPERACIÓN

Reutilizar el sistema existente de quedar colgado.

Clasificar los bordes:

- Protegidos.
- Expuestos con agarre.
- Caída recuperable.
- Caída definitiva.

Al quedar colgado, el portador pierde la mercancía.

Si la mercancía cae a una superficie inferior accesible, debe seguir disponible.

Incorporar rampas para regresar al nivel principal.

Los bots deben poder utilizar estas rutas.

No crear zonas de recuperación sin salida.

Los obstáculos deben favorecer situaciones de peligro sin convertir cada contacto en un KO inevitable.

---

# 21. SPAWNS DE JUGADORES

Cuatro posiciones iniciales:

- Noroeste.
- Noreste.
- Suroeste.
- Sureste.

Deben tener tiempos de acceso comparables al patio central.

Evitar ventajas excesivas por posición inicial.

Rotar posiciones entre rondas.

Para respawns posteriores, evaluar:

- Proximidad de rivales.
- Trampas activas.
- Mercancías disponibles.
- Espacio libre.
- Seguridad.
- Accesibilidad.

No generar jugadores directamente sobre una mercancía.

No generar jugadores dentro de la zona de entrega.

Aplicar protección de respawn provisional si el sistema actual la contempla.

La protección debe finalizar si el jugador realiza una acción ofensiva o intenta recoger mercancía.

---

# 22. FUNCIONAMIENTO DE CADA RONDA

## Preparación

1. Limpiar mercancías anteriores.
2. Cancelar robos pendientes.
3. Reiniciar obstáculos.
4. Reiniciar personajes.
5. Restablecer habilidades.
6. Asignar posiciones.
7. Mostrar cuenta regresiva.
8. Reservar dos cacas normales.

## Inicio

1. Habilitar movimiento.
2. Iniciar temporizador.
3. Generar mercancías iniciales.
4. Activar IA.
5. Activar obstáculos.

## Desarrollo

- Entregas continuas.
- Reposición de normales.
- Aparición periódica de doradas.
- Robos.
- Derribos.
- KO.
- Respawns.
- Puntuación acumulativa.

No reiniciar posiciones después de una entrega.

## Últimos segundos

- Aviso visual al quedar 15 segundos.
- Cuenta regresiva durante los últimos 5 segundos.
- Mantener las reglas normales.

No aplicar multiplicadores.

## Fin de ronda

1. Cerrar puntuación.
2. Cancelar interacciones.
3. Desactivar nuevos spawns.
4. Registrar estadísticas.
5. Mostrar resultados.
6. Mantener puntos acumulados.
7. Iniciar transición a la siguiente ronda.

La entrega debe haberse validado antes del cierre del temporizador.

---

# 23. INTELIGENCIA ARTIFICIAL

No crear una IA completamente nueva si ya existe una arquitectura adecuada.

Extender la IA actual con decisiones estratégicas específicas del modo.

Estados sugeridos:

- SEEK_LOOT
- CARRY_LOOT
- SEEK_DELIVERY
- EVADE
- CHASE_CARRIER
- INTERCEPT_CARRIER
- ATTEMPT_STEAL
- DEFEND_LOOT
- CONTEST_DROPPED_LOOT
- AVOID_HAZARD
- RECOVER
- RESPAWN

## 23.1. Evaluación de mercancías

Cada bot debe considerar:

- Tipo.
- Valor.
- Distancia.
- Tiempo de acceso.
- Competidores cercanos.
- Riesgo.
- Posibilidad de entrega.
- Destino.
- Estado de obstáculos.

No hacer que todos prioricen siempre la dorada.

Una normal cercana puede representar una mejor oportunidad.

## 23.2. Bot portador

Priorizar entregar.

Evaluar:

- Inodoro válido más conveniente.
- Distancia.
- Riesgo de robo.
- Enemigos cercanos.
- Rutas disponibles.
- Obstáculos.
- Habilidades listas.

Utilizar habilidades defensivamente cuando corresponda.

Evitar quedar acorralado.

## 23.3. Bot perseguidor

No perseguir siempre desde atrás.

Evaluar:

- Trayectoria probable del portador.
- Destino probable.
- Cruces disponibles.
- Tiempo de llegada a puntos de intercepción.
- Estado del puente.
- Alcance de habilidades.
- Posibilidad de robo directo.

## 23.4. Bot ladrón

Acercarse al portador.

Intentar mantener contacto.

Cancelar cuando la situación resulte desfavorable.

Después del robo, cambiar inmediatamente al comportamiento de transporte.

## 23.5. Perfiles de comportamiento

Crear perfiles configurables:

RECOLECTOR:
Prioriza entregas normales y seguridad.

AGRESIVO:
Prioriza robos, derribos y combate cercano.

OPORTUNISTA:
Prioriza mercancías libres y situaciones ventajosas.

INTERCEPTOR:
Prioriza anticipar rutas de portadores.

Los perfiles son tendencias, no roles rígidos.

Todos deben poder recoger, robar, combatir y entregar.

## 23.6. Limitaciones humanas

- Tiempo de reacción configurable.
- Errores de predicción.
- Decisiones imperfectas.
- Variabilidad.
- Sin conocimiento de eventos futuros.
- Sin acceso privilegiado a posiciones que deberían desconocer.

Evitar que todos los bots se comporten de manera idéntica.

---

# 24. NAVEGACIÓN

Adaptar la navegación existente.

Si resulta necesario, construir un grafo específico de la arena.

Nodos:

- Patio central.
- Spawns de mercancías.
- Cruces.
- Atajos.
- Rampas.
- Estaciones.
- Corredores.
- Plataformas inferiores.

Cada conexión debe contener:

- Distancia.
- Tiempo estimado.
- Riesgo.
- Disponibilidad.
- Requisito de salto.
- Sentido de fuerzas externas.
- Obstáculo asociado.

Las conexiones dinámicas deben actualizarse cuando cambia el estado del mapa.

Los bots deben poder esperar, cambiar de ruta o evitar un obstáculo temporalmente cerrado.

Implementar detección de bots atascados.

No resolver los bloqueos mediante teletransporte visible durante una persecución normal.

---

# 25. ANIMACIONES DE LAS CACAS

Crear una capa visual independiente de la lógica de gameplay.

Estados faciales:

IDLE:
Sonrisa, parpadeo y movimiento suave.

PICKED_UP:
Sorpresa.

CARRIED:
Mira alrededor.

CHASED:
Preocupación.

CONTESTED:
Expresión de tensión.

DROPPED:
Boca abierta y ojos asustados.

AIRBORNE:
Expresión exagerada de pánico.

DELIVERED:
Sorpresa o terror cómico antes de desaparecer.

GOLDEN:
Mismas animaciones, con brillo y partículas adicionales.

Implementar inicialmente expresiones simples mediante geometría, sprites faciales, morph targets o cambios de materiales, según el sistema existente.

No exigir un rig facial complejo.

No otorgar movimiento autónomo a las cacas en la primera versión.

---

# 26. ANIMACIONES DE LOS JUGADORES

Estados visuales adicionales:

- Recoger.
- Transportar.
- Intentar robo.
- Sufrir robo.
- Liberar mercancía.
- Entregar.

Priorizar la continuidad del movimiento.

Las animaciones no deben introducir retrasos involuntarios en las acciones.

Mantener compatibilidad con el sistema de animación actual.

Utilizar IK o anclajes de manos únicamente si la arquitectura ya lo permite o si existe una justificación técnica.

---

# 27. INTERFAZ Y EXPERIENCIA DE USUARIO

La interfaz debe ser sencilla y legible.

## HUD principal

Mostrar:

- Ronda actual.
- Tiempo restante.
- Puntuación de los cuatro jugadores.
- Identificación del jugador local.
- Estado de mercancía transportada.
- Destino válido.
- Eventos relevantes.

## Indicadores

Mercancía normal:

- Indicador marrón o neutro.
- Valor de 5 puntos.

Mercancía dorada:

- Indicador dorado.
- Valor de 15 puntos.
- Anuncio especial.

Portadores:

- Icono sobre el personaje.
- Diferenciación normal/dorada.

Inodoros:

- Indicador de entrega normal disponible.
- Indicador dorado adicional si es el destino especial.

## Robo

Mostrar progreso breve al iniciar un robo válido.

Informar al portador que están intentando quitarle su mercancía.

Evitar barras permanentes innecesarias.

## Eventos

Ejemplos:

- ¡CACA DORADA!
- ¡ROBO EXITOSO!
- ¡TE ROBARON!
- ¡ENTREGA! +5
- ¡ENTREGA DORADA! +15
- KO +1

No saturar la pantalla.

---

# 28. CONTROLES

Reutilizar el sistema de inputs existente.

Añadir una acción contextual configurable de interacción.

Comportamiento:

- Cerca de mercancía libre: recoger.
- Cerca de portador: mantener para robar.
- Transportando mercancía: no intentar recoger otra.
- Dentro de entrega válida: entrega automática.

Si coinciden varias interacciones, priorizar un objetivo válido de manera consistente.

Mostrar el objetivo seleccionado.

No generar robos involuntarios al intentar recoger una caca libre.

Mantener compatibilidad con teclado y mando cuando el proyecto ya la contemple.

---

# 29. AUDIO

Implementar audio provisional para:

- Aparición normal.
- Aparición dorada.
- Recogida.
- Inicio de robo.
- Robo exitoso.
- Robo fallido.
- Caída de mercancía.
- Grito caricaturesco.
- Entrega normal.
- Entrega dorada.
- Descarga de inodoro.
- Advertencias de obstáculos.
- Fin de ronda.

Las cacas deben tener sonidos expresivos y absurdos, no realistas.

Limitar la repetición excesiva de sonidos simultáneos.

---

# 30. DIRECCIÓN ARTÍSTICA

Primera etapa: GREYBOX.

Utilizar:

- Cubos.
- Cilindros.
- Rampas.
- Prismas.
- Materiales planos.
- Sombras sencillas.
- Cuadrículas de escala.

Paleta provisional:

- Suelos: gris claro.
- Estructuras: gris oscuro.
- Peligros: amarillo industrial.
- Cintas: azul.
- Residuos: verde.
- Mercancía normal: marrón.
- Mercancía especial: dorado.

No desarrollar todavía:

- Texturas complejas.
- Decoración definitiva.
- Simulación de fluidos.
- Iluminación avanzada.
- Modelos industriales de alta complejidad.

El mapa debe ser entretenido incluso utilizando únicamente primitivas.

---

# 31. CÁMARA

Mantener la cámara actual durante gameplay.

Comprobar que permita identificar:

- Portador.
- Mercancías disponibles.
- Inodoros.
- Obstáculos.
- Bordes.
- Otros jugadores.

Añadir modos de inspección:

- Isométrico ortográfico.
- Vista superior.
- Cámara libre de debug.

Para isométrica pura, utilizar orientación ortográfica equivalente a azimut de 45 grados e inclinación de aproximadamente 35,264 grados, adaptada al sistema de coordenadas del proyecto.

---

# 32. CONFIGURACIÓN CENTRALIZADA

Crear una configuración equivalente a la siguiente, adaptada al lenguaje y arquitectura del repositorio.

```json
{
  "mode": "loot",
  "match": {
    "players": 4,
    "rounds": 3,
    "roundDuration": 90,
    "countdownDuration": 3,
    "intermissionDuration": 5,
    "respawnDelay": 3
  },
  "scoring": {
    "normalDelivery": 5,
    "goldenDelivery": 15,
    "knockout": 1
  },
  "loot": {
    "normal": {
      "initialCount": 2,
      "maxActive": 2,
      "replacementDelay": 3
    },
    "golden": {
      "maxActive": 1,
      "firstSpawn": 25,
      "spawnInterval": 30,
      "skipWhenActive": true
    },
    "maxCarriedPerPlayer": 1,
    "spawnAnnouncement": 2,
    "formerOwnerPickupCooldown": 0.5,
    "preserveMovementSpeed": true
  },
  "steal": {
    "enabled": true,
    "duration": 0.8,
    "rangeH": 1.0,
    "successProtection": 1.0,
    "failedAttemptCooldown": 0.5
  },
  "delivery": {
    "normalAcceptAnyStation": true,
    "goldenRequiresAssignedStation": true
  },
  "hazards": {
    "conveyor": {
      "enabled": true,
      "relativeSpeed": 0.25
    },
    "bridge": {
      "enabled": true,
      "extendedDuration": 4,
      "warningDuration": 1,
      "retractDuration": 0.5,
      "retractedDuration": 2,
      "extendDuration": 0.5
    },
    "rotatingArm": {
      "enabled": true
    },
    "sewageDischarge": {
      "enabled": true,
      "idleDuration": 4,
      "warningDuration": 1,
      "activeDuration": 2,
      "cooldownDuration": 1
    }
  },
  "networking": {
    "enabled": false
  }
}
```

Estos valores constituyen una configuración inicial de diseño, no valores finales de balance.

---

# 33. HERRAMIENTAS DE DEBUG

Crear un panel de desarrollo que permita:

- Iniciar una ronda.
- Reiniciar ronda.
- Terminar ronda.
- Modificar duración.
- Cambiar puntuación.
- Añadir bots.
- Eliminar bots.
- Generar caca normal.
- Generar caca dorada.
- Eliminar mercancías.
- Forzar caída de mercancía.
- Forzar entrega.
- Activar/desactivar robo.
- Ajustar duración de robo.
- Ajustar alcance de robo.
- Cambiar límite de mercancías.
- Cambiar frecuencia de spawns.
- Activar/desactivar obstáculos.
- Ajustar fuerzas.
- Ajustar velocidades.
- Mostrar colliders.
- Mostrar puntos de aparición.
- Mostrar zonas de entrega.
- Mostrar zonas de KO.
- Mostrar bordes recuperables.
- Mostrar rutas de bots.
- Mostrar estados de bots.
- Mostrar propietario de cada mercancía.
- Mostrar transiciones de estado.

El panel no debe aparecer en builds de distribución.

---

# 34. TELEMETRÍA

Registrar por partida:

- Puntuación total.
- Entregas normales.
- Entregas doradas.
- Robos intentados.
- Robos exitosos.
- Robos cancelados.
- Derribos de portadores.
- Mercancías recuperadas.
- Tiempo medio de transporte.
- Tiempo medio hasta entrega.
- Rutas utilizadas.
- KO por jugador.
- KO ambientales.
- Tiempo de bots atascados.
- Spawns bloqueados.
- Errores de transición.
- Puntuaciones rechazadas por duplicación.

Utilizar estos datos para ajustar el diseño.

No equilibrar únicamente mediante intuición.

---

# 35. CASOS DE PRUEBA OBLIGATORIOS

Probar:

1. Recogida normal.
2. Recogida simultánea.
3. Jugador intentando transportar dos mercancías.
4. Robo válido.
5. Robo cancelado por distancia.
6. Robo cancelado por derribo.
7. Robo simultáneo por varios jugadores.
8. Robo y entrega durante el mismo paso de simulación.
9. Derribo y entrega simultáneos.
10. KO del portador.
11. Portador colgado.
12. Mercancía al vacío.
13. Mercancía en plataforma recuperable.
14. Mercancía dentro de geometría.
15. Entrega normal en ambos baños.
16. Entrega dorada en baño incorrecto.
17. Entrega dorada en baño correcto.
18. Reposición de normales.
19. Aparición periódica de dorada.
20. Bloqueo de una segunda dorada.
21. Respawn con spawn ocupado.
22. Fin de ronda durante un robo.
23. Fin de ronda durante entrega.
24. Fin de ronda con spawns pendientes.
25. Reinicio completo entre rondas.
26. Bots recogiendo mercancías.
27. Bots realizando entregas.
28. Bots robando.
29. Bots evitando obstáculos.
30. Bots recuperándose de caídas.
31. Partidas completas sin intervención humana.
32. Regresiones en los modos existentes.

Definir un orden determinista de resolución de eventos simultáneos y documentarlo.

No depender del orden accidental de ejecución de componentes visuales.

---

# 36. ROADMAP DE IMPLEMENTACIÓN

La numeración H5 es provisional. Adaptarla a la planificación real del repositorio.

## H5.0 — Auditoría y planificación

- Inspeccionar código.
- Medir físicas.
- Identificar sistemas reutilizables.
- Crear documentación.
- Crear configuración inicial.
- Establecer pruebas de referencia.

Entregable:
Plan técnico basado en el repositorio real.

## H5.1 — Greybox estático

- Construir arena.
- Crear plataformas.
- Construir rampas.
- Crear corredores.
- Crear obstáculos estáticos.
- Crear spawns.
- Crear zonas de caída.
- Validar movimiento y cámara.

Entregable:
Arena recorrible sin mercancías ni obstáculos dinámicos.

## H5.2 — Mercancía básica

- Crear caca normal.
- Crear máquina de estados.
- Implementar recogida.
- Implementar transporte.
- Implementar liberación.
- Implementar recuperación física.

Entregable:
Mercancía transportable y recuperable.

## H5.3 — Entregas y puntuación

- Crear inodoros.
- Validar entregas.
- Integrar puntuación.
- Integrar rondas.
- Integrar respawn.

Entregable:
Modo jugable básico con mercancía normal.

## H5.4 — Spawns múltiples

- Crear cinco posiciones.
- Implementar selección ponderada.
- Implementar avisos.
- Implementar reposición.
- Garantizar máximo de dos normales.

Entregable:
Partida con varias mercancías simultáneas.

## H5.5 — Robo directo

- Implementar interacción contextual.
- Implementar intentos.
- Implementar progreso.
- Implementar cancelaciones.
- Implementar transferencia.
- Implementar protección.
- Resolver simultaneidad.

Entregable:
Robo funcional entre personajes.

## H5.6 — Caca dorada

- Crear variante visual.
- Implementar temporizador.
- Implementar destino asignado.
- Implementar puntuación especial.
- Implementar anuncios.

Entregable:
Evento dorado completo.

## H5.7 — Bots

- Adaptar selección de objetivos.
- Implementar transporte.
- Implementar entregas.
- Implementar persecución.
- Implementar robos.
- Implementar interceptaciones.
- Implementar perfiles de comportamiento.

Entregable:
Partidas completas entre bots.

## H5.8 — Obstáculos dinámicos

Implementar uno por uno:

1. Cinta transportadora.
2. Puente retráctil.
3. Brazo giratorio.
4. Descarga de residuos.

Probar independientemente cada incorporación.

Entregable:
Arena dinámica funcional.

## H5.9 — Bordes y recuperación

- Integrar agarre de bordes.
- Validar liberación.
- Crear zonas inferiores.
- Validar navegación.
- Corregir mercancías inaccesibles.

Entregable:
Sistema completo de recuperación.

## H5.10 — HUD y feedback

- Marcador.
- Temporizador.
- Indicadores.
- Destinos.
- Progreso de robo.
- Eventos.
- Audio provisional.

Entregable:
Interfaz funcional y legible.

## H5.11 — Personalidad de las cacas

- Ojos.
- Boca.
- Parpadeo.
- Expresiones.
- Animaciones secundarias.
- Reacciones.
- Material dorado.

Entregable:
Mercancías con identidad propia.

## H5.12 — Playtesting y balance

- Partidas con humano y bots.
- Partidas exclusivamente entre bots.
- Telemetría.
- Ajustes de mapa.
- Ajustes de tiempos.
- Ajustes de robo.
- Ajustes de spawns.
- Ajustes de puntuación.
- Optimización.

Entregable:
Versión estable de El Botín.

## H5.13 — Arte definitivo

Solo comenzar después de aprobar la jugabilidad.

- Modelado definitivo.
- Materiales.
- Texturas.
- VFX.
- Iluminación.
- Ambientación.
- Audio definitivo.

No comenzar automáticamente esta fase.

---

# 37. CRITERIOS DE ACEPTACIÓN GENERAL

La versión del modo El Botín se considerará funcional cuando:

- Cuatro participantes puedan jugar tres rondas completas.
- Las cacas normales aparezcan y se repongan correctamente.
- Las doradas aparezcan según su temporizador.
- Nunca se supere el límite de mercancías.
- Los jugadores puedan recoger y transportar.
- Los jugadores puedan robarse mercancías.
- Los derribos provoquen liberaciones válidas.
- Las mercancías puedan recuperarse.
- Ambos inodoros funcionen.
- Las doradas solo se entreguen en su destino válido.
- La puntuación sea correcta.
- Los bots puedan completar partidas.
- Los obstáculos funcionen sin bloqueos permanentes.
- La interfaz comunique los objetivos.
- No existan duplicaciones.
- No existan mercancías permanentemente inaccesibles.
- No existan regresiones relevantes en otros modos.
- El rendimiento sea comparable al resto del juego.

---

# 38. OBJETIVOS PROVISIONALES DE BALANCE

Utilizar como hipótesis iniciales:

- Entregas claramente más rentables que KO.
- Todas las rutas utilizadas durante playtesting.
- Ninguna ruta concentra más del 70 % de los recorridos.
- Robos exitosos posibles, pero no inevitables.
- El portador dispone de oportunidades reales de defensa.
- La dorada genera disputas sin invalidar las normales.
- Los bots no forman continuamente una fila detrás del portador.
- Los obstáculos producen situaciones emergentes.
- La mayoría de KO procede de la interacción entre jugadores.
- Cero bloqueos permanentes.
- Cero duplicaciones.

Ajustar estos objetivos mediante resultados reales.

---

# 39. DOCUMENTACIÓN Y GIT

Mantener documentos equivalentes a:

- GAME_DESIGN_LOOT.md
- ARENA_LAYOUT.md
- AUDIT.md
- IMPLEMENTATION_PLAN.md
- LOOT_STATE_MACHINE.md
- BOT_AI.md
- BALANCE_CONFIG.md
- TEST_PLAN.md
- CHANGELOG.md

Por cada fase registrar:

- Objetivos.
- Archivos afectados.
- Decisiones.
- Parámetros.
- Pruebas realizadas.
- Resultados.
- Errores conocidos.
- Trabajo pendiente.

Realizar commits descriptivos.

Ejemplo:

feat(loot): implement collectible state machine

No mezclar cambios artísticos, refactorizaciones generales y nuevas mecánicas en un único commit.

No sobrescribir trabajo previo sin revisar su propósito.

---

# 40. INSTRUCCIÓN FINAL PARA EL AGENTE

No implementar todo este documento de una sola vez.

Comenzar por H5.0.

Inspeccionar el repositorio real y generar un plan técnico adaptado a los sistemas existentes.

A continuación, desarrollar únicamente H5.1: la geometría estática de la arena.

Utilizar la imagen isométrica adjunta como referencia principal.

Entregar una arena funcional, recorrible y verificable con las físicas actuales.

No implementar todavía la mercancía, el robo, las doradas ni las trampas dinámicas durante H5.1.

Al terminar cada fase:

1. Ejecutar pruebas.
2. Verificar regresiones.
3. Informar resultados.
4. Documentar limitaciones.
5. Identificar las decisiones pendientes.
6. Presentar los cambios para revisión.

No avanzar automáticamente a la siguiente fase.

La prioridad absoluta es construir un juego divertido, estable y fácil de ampliar.

FIN DEL DOCUMENTO.
