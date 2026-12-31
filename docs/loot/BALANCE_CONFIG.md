# Configuracion inicial y mediciones

## Activo en L1

- Datos geometricos: shared/factory-arena.ts, unidades H=1.4 m, metros en snapshots.
- Solo local. Seleccionar El Botin aplica 1 humano + 3 bots, rondas 3 x 90 s, respawn 3 s. Numero de bots y rondas editables en lobby.
- KO de prueba conserva puntuacion actual, podio y revancha. No representa el scoring definitivo del modo.
- Original conserva su arena, peligros, presets y opciones existentes; local sigue ofreciendo hasta 12 bots.
- Habilidades, locomocion, saltos, masa y fuerzas no se cambian para este mapa.
- Medicion nueva del salto a carrera: elevacion 1.0641 m, recorrido 3.8235 m, vuelo 0.600 s. No usar esta distancia como salto garantizado desde parado.
- Frenado de referencia previo: 0.828 m; respuesta al 90% de carrera 0.233 s. El controlador sigue respondiendo a impulsos.
- Captura de borde: banda exterior 0.12-0.48 m y altura de torso entre labio-1 m y labio+0.25 m, solo descendiendo. No capturar juntas internas.

## Parametros del GDD reservados para fases posteriores

Entregas normal/dorada 5/15, KO 1; dos normales y una dorada maxima; reposicion 3 s; aviso 2 s; oportunidades doradas 25/55/85 s; robo 0.8 s a 1 H; proteccion de robo 1 s y de recogida anterior 0.5 s. Preparacion 3 s e intermedio 5 s. No implementar ni simular estos parametros hasta sus fases.

Pendientes: ajuste humano de anchuras, dificultad de rampas con combate, uso real de todas las rutas y camara a traves de coberturas. No afirmar balance a partir de tests tecnicos.

## L2 activo - una caca normal

DEFAULT_LOOT en shared/loot.ts; rangos, unidades y pasos en LOOT_FIELDS, validados por validateLoot. TrainingOptions.lootConfig permite ajustar la sesion local. Panel F2 > Mercancia normal L2 (solo servidor de desarrollo) aplica y reconstruye la sesion.

| Parametro                   | Default                                                        |
| --------------------------- | -------------------------------------------------------------- |
| Recogida                    | F, rango 3D 1.35 m, autoPickup false                           |
| Cuerpo libre                | esfera radio 0.25 m, masa 1.5 kg                               |
| Contacto                    | restitucion 0.3, friccion 0.7                                  |
| Anclaje                     | +1.02 m sobre torso, 0.06 m hacia delante                      |
| Salida al perder            | hereda 70% de velocidad, +1.5 m/s vertical y +1.2 m/s frontal  |
| Proteccion antiguo portador | 0.5 s; los otros actores pueden recoger inmediatamente         |
| Recuperacion                | aviso 2 s, confirmacion de inaccesible/penetracion 3 s         |
| Velocidad libre maxima      | 10 m/s, freno por impulso sobre la caca, nunca sobre personaje |

Una sola mercancia en L2; sin doradas ni entregas. El KO de prueba conserva puntuacion existente. No hay penalizacion de masa, velocidad, resistencia o habilidades al transportar. No hay liberacion voluntaria todavia.

## Apoyo en pendientes y AI local

slopeBalance del personaje: default2, rango1-3, multiplicador sin unidades; F2 > Apoyo en pendientes. Activa rigidez/limite de torque x2 y amortiguacion x sqrt(2) solo sobre apoyo de normal.y<0.98, con control y sin impacto. Presets version1 anteriores completan default. No modifica friccion/gravedad/salto. Trampa mantiene su impulso/derribo.

Parametros de objetivos/desvio en LOOT_BOT_TUNING (simulation/bots/loot-goal.ts): combate defensivo2.4m, amenaza3.5m, espacio de evasion2.5m, atasco0.9s con progreso menor0.3m, bloqueo temporal3s. No altera estadisticas fisicas de bots.
