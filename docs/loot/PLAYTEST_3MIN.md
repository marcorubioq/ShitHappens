# El Botin L2 - partida observada de 3 minutos

## Modalidad y alcance

Solicitud expresa: 3 minutos con bots, agente fiscalizador y arranque 3-2-1-YA. Una ronda local de 180 s, humano asistido por teclado/mouse + 3 bots de juego, mapa El Botin, ninguna regla de entrega/robo/dorada. No es un playtest humano. Sin pruebas multiplayer ni paquete nuevo.

La cuenta inicial detiene mundo, inputs y reloj de ronda durante 3 s. YA dura 0.6 s con juego activo. Se comprobo en unit test y en capturas/registro de esta misma partida. No se repitio una segunda partida larga para ocultar problemas.

## Evidencia

Directorio: test-results/loot-match-3min-observed-v1.

- match-3min.webm: grabacion, 43,482,831 bytes.
- samples.ndjson: 363 muestras, aproximadamente cada 0.4-0.6 s, snapshots completos, metricas y errores.
- summary.json: resultado final; analysis.json: calculos deduplicados por ID de evento.
- frame-000/001/002/003.png: cuenta inicial; luego capturas cada ~15 s; final.png: podio.
- Script: scripts/playtest/loot-match.ts, usando API normal de teclado/mouse. No teletransporta actores ni asigna puntuacion/propiedad.

Fiscalizador independiente: agente loot_match_observer, inspeccion de registros y seis capturas durante la partida; conclusiones contrastadas con analysis.json. No se afirma analisis de audio ni inspeccion de cada frame del video.

## Resultado tecnico

- Ronda completa: 180.0 s simulados, 183.123 s reales desde click de comienzo hasta cierre de registro.
- Cero pageerror/crash registrados. Un solo objeto en todas las muestras, sin dos propietarios simultaneos.
- 6 recogidas: 5 humano asistido y 1 Bot1. 6 liberaciones. 3 recuperaciones; 4 apariciones contando la inicial.
- En las tres recuperaciones, el objeto cruza el kill plane. Este playtest no valida penetracion persistente ni recogida simultanea; eso queda cubierto por tests unitarios de L2.
- Error maximo de articulacion muestreado: 0.06679 m, Bot1 a sim75.28 s. No equivale a un maximo observado en cada tick.
- FPS muestreados: mediana36.78, minimo16.88, maximo50.33. Step de simulacion mediano0.533 ms, maximo2.482 ms. Chromium headless con grabacion e instrumentacion; no sustituye medicion de GPU real del usuario.

| Participante    | KOs | Caidas | Puesto |
| --------------- | --- | ------ | ------ |
| Bot3            | 7   | 6      | 1      |
| Bot2            | 7   | 7      | 2      |
| Bot1            | 3   | 9      | 3      |
| Humano asistido | 1   | 4      | 4      |

26 caidas, 18 KOs atribuidos. Scoring aun es KO de exploracion, no puntaje de mercancia. No interpretar esta clasificacion como balance del modo final.

## Cronologia resumida

Tiempos de primera muestra que contiene el evento; precision limitada por el muestreo, no timestamps exactos del impacto.

| Simulado         | Hecho                                                        |
| ---------------- | ------------------------------------------------------------ |
| 0 s              | Normal disponible, cuenta3-2-1 sin consumir180s              |
| ~98 s            | Humano recoge por primera vez                                |
| ~111.68 s        | Queda colgado y pierde mercancia                             |
| ~115.65-118.90 s | Dos nuevas recogidas y perdidas por derribo                  |
| ~122.80 s        | Caca cruza Y=-8.024 y entra en recuperacion                  |
| ~125.05 s        | Reaparece una unica normal; recogida humana ~125.93          |
| ~161.67 s        | Nueva perdida humana                                         |
| ~162.15 s        | Bot1 recoge oportunistamente                                 |
| ~165.57 s        | Bot1 pierde mercancia                                        |
| ~168.53-170.57 s | Segunda recuperacion tras caer bajo kill plane y reaparicion |
| ~171.50 s        | Humano recoge                                                |
| ~177.47 s        | Perdida durante caida/KO                                     |
| ~177.93-179.65 s | Tercera recuperacion y reaparicion                           |
| 180 s            | Cierre de ronda y podio, sin continuar simulando             |

## Torpezas y limites que importan

1. **La primera disputa de mercancia tarda demasiado.** Casi98s hasta recoger. Los bots de L2 persiguen combate, no buscan mercancia: limite conocido de estrategia, no fallo nuevo de propiedad. Habra que integrar objetivos de botin en su fase, sin fingir que esta partida ya valida entregas.
2. **El ayudante humano se bloquea en una baranda tras respawn.** El script conserva su waypoint de apertura, sin recalcular ruta desde el nuevo spawn. Se observo inmovilidad de ~18.5s cerca de sim34-52. Esto reduce cobertura y no debe atribuirse automaticamente al jugador humano o a la IA de bots. Corregir el ayudante antes de la siguiente prueba solicitada.
3. **Bastantes caidas: 26 en tres minutos.** Registrar como hipotesis de dificultad de rutas/combate, no concluir que son excesivas sin playtest humano. Revisar tramos estrechos y acceso a rampas con empujones en otra tarea autorizada.
4. **Los inodoros son atravesables.** Captura frame139 muestra al portador intersectando el marcador. Es el placeholder no solido documentado en L1/L2; en L3 debera definirse collider, entrada y validacion de entrega. No se otorgan puntos por estar alli en esta fase.
5. **Rendimiento pendiente en GPU real.** La grabacion headless baja a ~17FPS; el coste medio de simulacion no indica que Rapier sea el cuello principal. No extrapolar al PC del usuario.

Mantener los cambios de gameplay fuera de este informe: no se alteraron fisicas, bots, mapa o reglas de loot durante la ronda. Solo se implemento la cuenta inicial pedida. Siguiente paso requiere revision del usuario; no avanzar automaticamente a L3 ni repetir playtest largo.

## Cierre del fiscalizador independiente

- Confirma180s de juego,363 muestras y cero errores; cuenta inicial congelada y YA habilita juego.
- Confirma las6 recogidas/6 perdidas/3 recuperaciones, con un solo objeto/propietario coherente. Una recogida fue de Bot1. No extrapola validacion a casos no ejercitados, como penetracion persistente o entrega.
- No encontro inmovilidad activa sostenida en bots al excluir derribo/grip/respawn: mayores tramos con desplazamiento menor0.75m fueron1.03s Bot1,1.03s Bot2 y1.57s Bot3. Humano asistido18.52s en sim33.93-52.45 contra baranda, atribuible al ayudante.
- Suma muestreada de cuerpos:21-23, incluyendo caca y apoyos temporales de agarre; articulaciones acotadas en las muestras.
- Revision visual frame124: caca cayendo junto shortcut azul; frame139: manos sostienen carga y cuerpo atraviesa inodoro placeholder; frame170: barra/indicacion de carga de vomito permanece durante respawn aunque habilidad esta bloqueada, ruido UX menor a revisar.
- Prioridad: dar ritmo al objetivo. La estrategia de mercancia aun no existe en L2; casi98s de combate periferico antes de primera recogida. No se implementa AI nueva automaticamente para resolverlo.

## Checks de cierre

Lint/typecheck/build correctos. Cuenta atras:3 tests dirigidos de RoundMatch aprobados. Suite global:145 assertions aprobadas en32 archivos, pero resultado no limpio por ECONNRESET asincrono en test existente de signaling-server, mismo problema preexistente registrado antes. No se suprime ni cambia ese test. Log test-results/loot-countdown-unit-full.txt. Build conserva aviso preexistente por tamano de bundle. La grabacion de esta unica partida valida navegador/cuenta inicial; no se hace otra ronda larga sin solicitud.
