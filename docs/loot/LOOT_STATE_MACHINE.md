# Maquina de estados de mercancias - pendiente L2

L1 no contiene entidades de mercancia, propiedad, recogida ni puntuacion de entregas. Los cinco anillos son marcas de layout, no objetos.

Propuesta para revisar en L2: pending -> spawning -> available -> carried/contested -> dropped -> delivered/recovery_pending -> despawned. Identidad y transiciones viviran en simulation, snapshots en shared; render nunca sera autoridad. Transferencias atomicas, una unidad por actor, sin duplicacion por evento. Consultar GDD para condiciones y TEST_PLAN para simultaneidad. Esta propuesta no es implementacion.
