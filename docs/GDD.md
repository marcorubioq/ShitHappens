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

## Revisión local autorizada: doce bots

El usuario pide mantener doce bots de forma permanente en entrenamiento local (trece participantes con el humano). Esto sustituye el límite local de tres bots descrito en el MVP original. Online sigue sin implementarse y su capacidad no se cambia en esta tarea. Arena existente con cuatro placas direccionales y hélice reforzada; sin mapas extra.

## Ciclo local solicitado

Configuración inicial de tres rondas de 120 segundos, editable de 1–9 rondas y 30–600 segundos por ronda. Clasificación por KOs acumulados y menos caídas, empate completo compartido. Resumen, siguiente ronda, podio y revancha implementados localmente antes del trabajo de red por solicitud expresa del usuario. Doce bots por defecto. No implica aceptación automática de hitos ni implementación de multiplayer.

## Online P2P: primera etapa autorizada

Dos humanos, anfitrión autoritativo y hasta dos bots con las mismas reglas. Salas privadas mediante código y WebRTC; señalización mínima sin servidor de física. Esta elección sustituye Colyseus en la etapa actual por solicitud del usuario. Cuatro humanos y despliegue entre redes quedan pendientes. El modo local de doce bots permanece disponible.

## Excepcion autorizada: El Botin

El usuario autoriza una segunda variante local manteniendo el mapa original. [GDD El Botin](loot/GAME_DESIGN_LOOT.md) especifica el modo futuro; entrega actual limitada a auditoria y geometria estatica L0/L1. Imagen isometrica aprobada para distribucion espacial, GDD para funciones. Mercancias, robos, entregas y doradas quedan pendientes de validar geometria. No cambia alcance del online en pausa ni acepta automaticamente hitos.

## Avance autorizado a L2

Tras el greybox, usuario autoriza recoger con F una caca normal, transporte con manos sobre cabeza, perdida fisica y recuperacion. Esta implementacion parcial valida la mercancia antes de entregas/robo/doradas. No implica aceptacion global de El Botin ni autorizacion para avanzar mas fases.
