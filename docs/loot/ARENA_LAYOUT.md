# La Fabrica - layout L1

Referencia espacial aprobada: an_isometric_low_poly_3d_game_arena_map_scene_on.png. Norte = Z negativo, sur = Z positivo, izquierda = X negativo. La imagen manda la disposicion; el GDD explica funciones. Greybox, no arte final.

| Elemento                       | Dimensiones / posicion actual                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------- |
| H                              | 1.4 m, altura de capsula real                                                         |
| Envolvente                     | 30 H x 24 H = 42 x 33.6 m; esquinas exteriores biseladas                              |
| Patio octogonal                | 10 H x 8 H = 14 x 11.2 m, bisel de esquina 1 H; cota +0.7 m                           |
| Rutas exteriores               | 4 H = 5.6 m ancho nominal, cota 0                                                     |
| Atajos N/S                     | 3 H = 4.2 m ancho, 4 H = 5.6 m largo; cota 0.7 a 1.4 m                                |
| Accesos laterales              | Rampas 4 H = 5.6 m largo, 3 H = 4.2 m ancho; cota 0 a 0.7 m                           |
| Estaciones N/S                 | 5 H x 4 H = 7 x 5.6 m, centradas Z +/-14 m; cota +1.4 m                               |
| Rampas laterales de estaciones | 2.5 H = 3.5 m largo, 4 H = 5.6 m ancho; subida 1.4 m                                  |
| Recuperacion inferior          | Cuatro repisas, cota -2.1 m; rampas ampliadas a 7.42 m, pendiente aprox. 17.7 grados  |
| Coberturas                     | Cuatro bloques exteriores, cuatro esquinas en L en patio, flancos de estaciones       |
| Barandas                       | Parciales: pared exterior, labios de huecos en tramos norte/sur; resto expuesto       |
| Reserva de spawns              | Cinco anillos de posicion en patio, sin mercancías ni temporizador                    |
| Peligros futuros               | Cinta azul norte, puente amarillo sur, brazo estatico oeste y tuberia/zona verde este |

Las repisas inferiores son la adaptacion jugable del GDD: estan bajo los cuatro vacios, no sustituyen el vacio por un suelo completo. Cada una vuelve a la conexion lateral por rampa. El brazo tiene colision estatica; la tuberia y los inodoros son marcadores visuales sin collider de gameplay por ahora. Los suelos, rampas, bloques, soportes y barandas si tienen colision real.

## Datos y ajustes

packages/shared/src/factory-arena.ts centraliza FACTORY_CONFIG y cada primitiva con ID propio: poligono XZ, altura, pendientes X/Z, espesor, color y rol. FACTORY_SURFACES y FACTORY_SOLIDS son independientes de arena.ts; no mutar globals del mapa original. Las mismas posiciones de vertices generan convex hulls Rapier y meshes Three. Ajustar elementos en estos datos, no en render/physics por separado. El grafo se reconstruye desde superficies al cargar.

Las proporciones horizontales estan expresadas en H en las tablas de primitivas; modificar ancho/profundidad requiere editar los puntos correspondientes del layout, no solo la envolvente de configuracion. No se ofrece editor de mapa interactivo en L1.

## Inspeccion

F6 alterna gameplay, ortografica isometrica pura (45 grados azimut / 35.264 elevacion), superior y camara libre orbital con desplazamiento. En libre: arrastrar izquierdo orbita, derecho desplaza, rueda acerca/aleja. Son controles de inspeccion, separados del mouse libre capturado del gameplay. Volver con F6 a gameplay y hacer clic para capturar mouse.

Colliders: F2, reutilizar casilla de visualizacion existente. No se ha hecho playtest humano ni se ha aprobado el mapa.

# La torre central - layout T1

Segundo mapa de El Botín, elegido por Adrian (2026-12-31). Misma envolvente que La Fábrica (30 H x 24 H). Datos en packages/shared/src/tower-arena.ts con las mismas primitivas; `lootLayout(map)` (shared/loot-maps) entrega el mapa que usan física, navegación, mercancía, vista y sonido. `TrainingOptions.lootMap` y `RoomSettings.lootMap` lo eligen; sin valor, La Fábrica.

| Elemento            | Dimensiones / posicion actual                                   |
| ------------------- | --------------------------------------------------------------- |
| Suelo               | Cota 0 alrededor de la torre; la huella de la torre queda fuera |
| Bases               | 5 H x 9 H en X = ±12,5 H, cota 3 H; estaciones oeste y este     |
| Pasarelas           | 1,5 H de ancho entre X = ±7,5 H y ±3,7 H, cota 2 H              |
| Rampa base-pasarela | 2,5 H de largo, pendiente 0,4                                   |
| Rampas suelo-base   | Dos por base, 7,5 H de largo, 1,5 H de ancho, pendiente 0,4     |
| Torre               | 4,4 H x 4,4 H, cima a 3,5 H; hueco de 1,5 H desde cada pasarela |
| Hélice              | La misma de La Fábrica, sobre la cima de la torre               |

Pendiente: montacargas, cintas, ventiladores y chorro sorpresa; modo por equipos; playtest humano y aprobación del mapa. La vista previa del menú es un dibujo esquemático generado desde los datos, no una captura.

# El zigzag - layout Z1

Tercer mapa de El Botín, el más difícil (pedido de Adrian, 2027-01-01). Datos en packages/shared/src/zigzag-arena.ts. El mapa es simétrico al girarlo media vuelta: bases en las esquinas noroeste y sureste.

| Elemento      | Dimensiones / posicion actual                                                  |
| ------------- | ------------------------------------------------------------------------------ |
| Bases         | 5 H x 7 H en (±12,5 H, ±8,5 H), cota 3 H, con muro en los dos lados exteriores |
| Rampa alta    | 5 H de largo y 1 H de ancho, de 3 H a 2 H                                      |
| Descanso      | 4 H x 2 H, cota 2 H                                                            |
| Rampa baja    | 6 H de largo y 1 H de ancho, de 2 H al suelo central                           |
| Suelo central | 8 H x 6 H, cota 0, con la hélice en el centro a ras de suelo                   |
| Piedras       | Cinco de 1,2 H, subiendo 0,5 H cada una desde el suelo central hasta la base   |

Pendiente: ascensor central único y plataformas que van y vienen; playtest humano.

# El vaivén - layout V1

Cuarto mapa de El Botín, a partir del dibujo de Adrian (2027-01-02). Datos en packages/shared/src/vaiven-arena.ts. Tres cotas: bases 0, anillo 1 H, centro 2 H. Los huecos son vacío.

| Elemento    | Dimensiones / posicion actual                                                               |
| ----------- | ------------------------------------------------------------------------------------------- |
| Centro      | Octágono de 8 H, cota 2 H; la caca aparece en un círculo de 0,8 H que la barra no alcanza   |
| Barra       | Dos brazos de 1,3 H a 3,7 H del centro, 1,1 rad/s; cada punto se barre cada 2,9 s           |
| Esquinas    | Cuatro octágonos de 5,2 H, cota 1 H, con un trampolín de 0,7 H de radio y espacio alrededor |
| Norte y sur | Plataformas de 4,4 H x 3,4 H, cota 1 H, con un lanzador que tira hacia el centro            |
| Rampas      | 1,8 H de ancho (2,5 m), pendiente máxima 0,42                                               |
| Ascensores  | 2,6 H x 2,4 H, de 0 a 2 H, entre cada base y el puente del eje; uno al revés del otro       |
| Bases       | 4,4 H x 9,2 H en los extremos oeste (A) y este (B), sin puntos de aparición                 |

Cambios sobre el dibujo, para que se pueda jugar: tres cotas en vez de cinco, puentes de 2,5 m en vez de angostos, la plataforma móvil es un ascensor (no arrastra a nadie al vacío), y el lanzador, que el dibujo no ubica, va al norte y al sur. Nadie aparece en las bases.

Lo que se ve se modela en Blender con scripts/assets/vaiven-model.py, desde las mismas formas que usan las colisiones. Si el modelo no carga, quedan formas simples en el mismo lugar.
