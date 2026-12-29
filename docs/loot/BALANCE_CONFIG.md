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
