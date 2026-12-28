# Game Design Document — v0.1 (propuesta)

## Pitch

Shit Happens es un party arena brawler 3D de humor absurdo: cuatro personajes rechonchos se empujan, interrumpen y hacen caer a sus rivales mediante habilidades corporales y obstáculos de una arena pequeña de varios niveles.

## Pilares

1. Físicas con peso y control: inercia, rebotes, caídas, recuperación y elasticidad visual.
2. Caos legible: cada habilidad tiene una función táctica y una señal visual clara.
3. Posicionamiento vertical: los bordes, rampas y peligros son herramientas de combate.
4. Acceso inmediato: entrenamiento local con bots y, luego, partidas web privadas mediante código.

## MVP

- Cuatro participantes totales, humano + 0–3 bots localmente; online hasta cuatro con relleno opcional por bots.
- Free for All / Dirty Deathmatch, 180 segundos.
- Moverse, saltar, mear (empuje sostenido), vomitar (interrumpir/stun), cagar (trampa), peo (dash y knockback).
- Eliminar rivales al sacarlos de la arena; respawn 3 s; un punto por eliminación válida. Empates compartidos inicialmente.
- Una arena de blockout con 3 alturas, rampas, bordes abiertos y tres obstáculos simples.
- Cámara elevada en tercera persona, ajustable; evitar oclusiones y mareo.
- Sin barra de vida ni porcentaje de inestabilidad inicialmente. Las fuerzas físicas deben ser suficientes para generar eliminaciones. Reconsiderar solo tras playtests.

## Presentación

Personajes originales caricaturescos, sin desnudez necesaria; efectos estilizados. Geometría procedural durante el prototipo. Arte posterior en Blender (GLB/glTF, rig, morphs, PBR). La estética final y el nombre comercial están pendientes de validación; no copiar IP ajena.

## Fuera de alcance

Buffs, medidores corporales, lanzamiento de caca, vehículos, soft body volumétrico, matchmaking público, cuentas, progresión, personalización, compras, mobile y mapas adicionales. No desarrollar hasta que el núcleo haya sido validado.
