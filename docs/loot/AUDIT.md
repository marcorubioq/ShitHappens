# El Botin L0 - Auditoria previa a codigo

Base: checkpoint a1312ee, rama feat/loot-greybox. L0/L1 evita confundir estas fases con H5 online existente. Multiplayer en pausa. Referencia isometrica aprobada: C:/Users/mrubioq/Pictures/an_isometric_low_poly_3d_game_arena_map_scene_on.png. Usar su distribucion espacial y GDD para funciones.

| Sistema      | Implementacion comprobada                                                       | Integracion prevista                                                 |
| ------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Stack        | npm workspaces, TS estricto, Three 0.188, Rapier 0.21 WASM, React UI, Vite      | Sin dependencias nuevas                                              |
| Tick         | simulation/fixed-stepper.ts; main.tsx separa acumulador/render, fixedDelta 1/60 | Mantener un world.step por tick                                      |
| Mundo        | simulation/physics/lab-world.ts; LocalGameSession                               | Nueva seleccion de mapa sin suelo plano oculto                       |
| Personaje    | simulation/characters/character-simulation.ts, torso y 4 limbs dinamicos        | Reutilizar fuerzas, joints, estados, saltos y CCD                    |
| Input/camara | client/input/player-input.ts, camera/follow-camera.ts, chase-rig.ts             | WASD relativo, mouse capturado, zoom 5-8 m; mantener                 |
| Combate      | abilities/combat-system.ts y combat-geometry.ts                                 | Raycasts contra misma geometria; no cambiar habilidades              |
| KO/respawn   | arena/ko-tracker.ts; LocalGameSession.safeSpawn                                 | Elegir puntos seguros del mapa nuevo; kill plane -8                  |
| Bordes       | shared/arena.ts arenaLedge, CharacterSimulation.grabLedge                       | Consulta geometrica de bordes expuestos del nuevo mapa               |
| IA           | bots/bot-brain.ts emite PlayerInput; arena/arena-navigation.ts grafo original   | Navegacion geometrica del greybox, sin estrategias de botin aun      |
| Rondas       | gameplay/round-match.ts, shared/match.ts                                        | Conservar modo KO para explorar, no anticipar scoring entregas       |
| Menu/HUD     | TrainingMenu.tsx, CombatHud.tsx, Scoreboard, MatchResults, Podium               | Opcion separada El Botin - greybox local y aviso claro               |
| Arena        | shared/arena.ts globals, arena-physics.ts y client/rendering/arena-view.ts      | Modulo de datos factory-arena independiente; original intacto        |
| VFX          | combat-view.ts, liquid/view.ts, vomit-view.ts, FoodModel                        | Inyectar consultas de suelo para no dibujar suelo fantasma en huecos |
| Debug        | App, controller, world.debugRender                                              | Reutilizar colliders; inspeccion superior/isometrica del greybox     |
| Online       | client/networking + server/signaling-server.ts, shared/peer.ts                  | No extender protocolo ni habilitar mapa nuevo en sala                |

## Medidas verificadas y referencias

DEFAULT_CHARACTER: radio 0.3 m, halfSegment 0.4 m, altura de capsula 2*(0.3+0.4)=1.4 m = H; masa torso 60 kg + cuatro limbs, velocidad objetivo 6.5 m/s, aceleracion 24 m/s2, frenado 8, gravedad -16 m/s2, salto objetivo 1.1 m con gravedad de salto x1.4. Mediciones unitarias previas: elevacion 1.063 m, vuelo 0.617 s, freno 0.828 m, respuesta 90% 0.233 s. Alcance horizontal teorico a velocidad completa durante vuelo ~4 m, no garantia de salto entre bordes. Medir salto con movimiento y captura de borde en tests L1.

Combate vigente: meao 6 m, 42 m/s2 equivalentes a 60 kg; vomito 3-6 m y 200-500 N s segun carga; dash 8 m/s anadidos, cooldown 3 s. Preservar espacio lateral de combate; no requerir saltos obligatorios entre rutas principales.

## Riesgos y limites

Consultas originales de suelo, VFX y bots estaban acopladas al mapa original. Separar consultas por mapa, sin sustituir globals ni copiar reglas de movimiento. Colision y render deben consumir los mismos vertices. Rampas suaves y conexiones solapadas evitan escalones involuntarios. Referencia recibida antes de implementar geometria; validar proporciones mediante vista superior/isometrica. L1 no cumple criterios generales del modo completo. Defaults de 3 bots y 90 s solo al seleccionar el nuevo mapa; original conserva 12 bots y sus reglas actuales.

## Referencia de verificacion

Antes del mapa: 126 tests, lint/typecheck/build y prueba dirigida de carga aprobados en checkpoint. No repetir partidas grabadas ni pruebas de red. L1 agrega checks fisicos y un recorrido dirigido de navegador, sin sustituir playtest humano.

APIs verificadas en documentacion oficial: [Rapier ColliderDesc.convexHull](https://rapier.rs/javascript3d/classes/ColliderDesc.html#convexHull) y [Three OrbitControls](https://threejs.org/docs/pages/OrbitControls.html). Lockfile sin cambios.
