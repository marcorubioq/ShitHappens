# Mercancia basica - L2

## Autoridad y ciclo

LootSystem en simulation posee un cuerpo Rapier reutilizable y una unica caca normal por ronda. Shared expone tipos/config/snapshots. El render no cambia propiedad, puntuacion o fisicas.

available -> carried: F valida actor activo, no derribado/recuperando/colgado/fallen ni aturdido, distancia 3D <=1.35 m, linea de vision y proteccion de antiguo portador. La recogida automatica opcional pasa las mismas validaciones.

carried -> dropped: derribo, colgado o respawn/KO. Aturdimiento y empuje leves no sueltan por si solos. Desactiva fisica mientras transportada; pose logica se ancla sobre torso y render levanta ambas manos. No hay collider unido, nueva masa o penalizacion de velocidad del portador.

available/dropped -> recovery_pending: por debajo de kill plane, valores invalidos, penetracion persistente o inaccesibilidad confirmada durante 3 s. Una pieza accesible no se elimina por antiguedad. Repisas inferiores conservan mercancía recuperable.

recovery_pending -> available: esperar 2 s, elegir uno de los cinco puntos validos sin actor dentro y reactivar el mismo cuerpo. Si estan ocupados, esperar, sin crear objetos adicionales. La misma reserva repone la pieza entregada. El pool mantiene una sola pieza activa.

## Identidad y simultaneidad

ID loot-N vinculado a contador de ronda; revision incrementa al cambiar estado para evitar interpolar recogidas/respawns. Eventos con ID monotono para feedback; no son fuente de autoridad. Un solo objeto garantiza un propietario y una sola mercancia por actor en L2.

Orden fijo: obtener inputs humanos/bots; movimiento y combate; preparar limite de velocidad libre; world.step; finalizar personaje, agarre y KO/respawn; loot libera propiedad invalida, valida recuperacion y resuelve recogidas; finalizar reloj de ronda. Si hay derribo y F en mismo tick, gana invalidacion del personaje y no puede recoger. Si hay varios F validos, IDs de actor ordenados lexicograficamente; primer intento valido gana y el resto encuentra carried. Secuencia de input no puede reutilizar un F antiguo. Al cerrar ronda se elimina portador, se desactiva objeto y se bloquea avance; reset limpia eventos/proteccion/inputs y reserva una unica entidad.

En estado carried, el sistema primero valida al portador. Si sigue de pie, apoyado, sin aturdimiento y dentro del círculo de un inodoro en la cota correcta, registra una entrega, limpia al portador y pasa a recovery_pending. La transición sucede antes de actualizar el reloj de ronda. El evento delivered da feedback y el contador autoritativo aporta cinco puntos por entrega. La reposición reutiliza el mismo cuerpo.
