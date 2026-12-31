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
