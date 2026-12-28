# H3 — combate local: verificación (2026-12-28)

Estado: implementado en `feat/h3-combat`, pendiente de playtest y aceptación humana. El usuario autorizó H3 mediante «dale con eso» tras describirse el siguiente hito. No se atribuye a esa autorización un playtest humano de tres minutos de H2 que no se haya registrado. Sin commit, push, merge ni publicación; H4 no iniciado.

## Entrega y controles

| Control                                   | Acción                                              |
| ----------------------------------------- | --------------------------------------------------- |
| Clic izquierdo mantenido / E              | Chorro continuo                                     |
| Clic derecho / V                          | Preparar y vomitar en cono                          |
| Q                                         | Preparar y colocar trampa detrás del personaje      |
| Shift                                     | Peo: dash físico y empuje radial                    |
| Ratón sobre el suelo                      | Apuntar; el cuerpo gira físicamente hacia el cursor |
| Arrastrar botón central / Alt + izquierdo | Girar cámara                                        |
| Rueda                                     | Zoom                                                |
| F2                                        | Física, estados/cooldowns y parámetros de combate   |

WASD, salto, pausa, menú, reset y respawn se mantienen. Se separan disparo y giro de cámara para que el clic izquierdo no active ambas acciones. Los inputs de habilidad son booleanos por tick con secuencia validada; el canal mantenido se distingue de las pulsaciones de un solo uso. Soltar el botón, perder foco, cancelar el puntero, ocultar la pestaña o entrar a un formulario libera la entrada.

El HUD distingue preparación, canalización, cooldown, aturdimiento y protección anti-stun. Hay chorro amarillo, cono verde de vómito, anillos de preparación/peo, trampas marrones y estrellas de aturdimiento. Son geometrías procedurales silenciosas; no hay cuerpos físicos de partículas ni assets externos.

## Reglas implementadas

- **Chorro:** 4 m, fuerza continua de 720 N (objetivo de 12 m/s² sobre 60 kg), canal máximo 2 s y cooldown 2 s tras terminar. Movilidad objetivo durante canal al 45 %. Selecciona el primer objetivo dentro del barrido estrecho y recorta el alcance con raycast estático. Soltar, preparar otra habilidad, dash, stun, derribo, recuperación o caída cancela el canal.
- **Vómito:** alcance 2,5 m, semiángulo 0,75 rad, preparación 0,25 s, stun 0,8 s, cooldown 4 s desde inicio de preparación e impulso 120 N·s. Requiere cono, proximidad vertical y línea de visión. El stun cancela canal y preparación; no elimina impulso externo. Tras el stun hay 0,9 s de inmunidad a otro stun. La prueba de spam usa cooldown artificialmente corto para comprobar recuperación entre golpes.
- **Trampa:** preparación 0,4 s, cooldown 6 s desde la preparación, vida 15 s, radio 0,55 m y máximo dos por dueño (al poner una tercera se retira la más antigua). Solo se coloca sobre suelo válido, detrás y fuera del radio inmediato del personaje. Se arma tras 0,4 s; gracia propia 1 s. Después el dueño también puede activarla si vuelve. Cada trampa se consume con su primer objetivo válido y provoca impulso y derribo. Dos trampas superpuestas pueden activarse una vez cada una, pero no repiten daño/derribo después de consumirse.
- **Peo:** impulso que añade 8 m/s al conjunto físico, cooldown 3 s, radio 2 m y empuje radial 240 N·s con línea de visión. Un dash aéreo hasta aterrizar. No hay teleport ni invulnerabilidad. CCD y contactos físicos detienen el movimiento contra muros.

Los valores y rangos están en `packages/shared/src/combat.ts`; el panel F2 los valida y reconstruye la sesión para aplicarlos por igual a humano y bots. Cooldowns de vómito/trampa se gastan al comenzar preparación, incluso si se interrumpe. Preparar una habilidad impide iniciar otra. Los bots piden habilidades mediante el mismo PlayerInput y pasan por exactamente las mismas restricciones.

Respawn/reset limpia cooldowns, canal, preparación, stun y carga aérea; las trampas del dueño se eliminan al caer. La selección de respawn descarta también posiciones cercanas a trampas enemigas. Los conteos de usos de la sesión sirven para diagnóstico, no son puntos ni aciertos; se reinician al reiniciar entrenamiento.

## Arquitectura

CombatSystem gestiona cooldowns, canalización, preparación, stun/inmunidad, trampas y eventos. CombatGeometry realiza consultas estáticas con Rapier. LocalGameSession prepara locomoción con los modificadores vigentes, resuelve combate, aplica sus fuerzas/impulsos y avanza el mundo una sola vez. Esto evita borrar el empuje continuo al limpiar fuerzas de locomoción. Un stun resuelto durante el tick inhibe control a partir del siguiente tick; la canalización se cancela en la resolución del golpe.

La presentación consume snapshots y mantiene geometrías separadas de física. Los efectos conservan hasta 64 eventos visuales recientes y reutilizan geometrías; expiración, reset y cambio de sesión liberan recursos. Los eventos de gameplay no son partículas físicas ni red de partículas. No se ha implementado networking.

## Verificación ejecutada

Node 24.24.0 LTS y npm 11.16.0 en Windows. No se añadieron dependencias ni se modificó lockfile.

| Comando             | Resultado                                         |
| ------------------- | ------------------------------------------------- |
| `npm run lint`      | ESLint y Prettier correctos                       |
| `npm run typecheck` | Correcto, incluida simulación sin DOM             |
| `npm test`          | 36 tests correctos en ocho archivos               |
| `npm run build`     | Correcto; chunk de 5.166,39 kB / 1.894,35 kB gzip |
| `npm run test:e2e`  | Cinco pruebas Chromium contra build de producción |

Se conserva la advertencia conocida de bundle grande por WASM compat. La CI está configurada pero no se ha ejecutado en GitHub al no publicar cambios.

### Interacciones con Rapier real

Ocho pruebas nuevas cubren fuerza continua y conservación de movimiento después de soltar; límite de canal/cooldown; chorro y vómito bloqueados por un collider de muro; preparación/stun/interrupción e inmunidad anti-stunlock; límite, gracia, uso único y expiración de trampas; dash aéreo hasta aterrizar y CCD contra muro; configuración/input inválidos y reset; filtro de cono/rango y suelo; distancia de dash. Las regresiones H0–H2 se mantienen.

Medición de dash: con impulso inicial de 10 m/s, el personaje recorría aproximadamente 5,5 m hasta frenar. Ajustado a 8 m/s, el máximo observado fue **4,042 m** durante 120 ticks sobre suelo libre, partiendo quieto y sin mantener movimiento. La prueba exige 3,5–4,5 m y un desplazamiento pequeño en el primer tick, verificando que no es teleport. La distancia cambia al combinar movimiento, aire, impactos y parámetros de física; no se promete una distancia exacta en esas situaciones.

### 180 segundos simulados con bots

Se mantienen 10.800 ticks con un humano programado y tres bots, semilla 2026, incluyendo cruces, saltos e impactos debug periódicos. Resultado final: 180 s simulados, 20 cuerpos y 16 articulaciones constantes, estados/posiciones/rotaciones/velocidades finitos, 25 caídas y error máximo de anclaje 0,16334 m (límite de prueba 0,3 m en choques).

| Bot   | Chorro | Vómito/preparaciones | Trampa/preparaciones | Peo |
| ----- | ------ | -------------------- | -------------------- | --- |
| Bot 1 | 29     | 20                   | 13                   | 14  |
| Bot 2 | 36     | 24                   | 19                   | 8   |
| Bot 3 | 30     | 22                   | 17                   | 11  |

Son activaciones/preparaciones, no aciertos garantizados. Se observan persecución, recuperación y respawn. El test comprueba que cada bot usa las cuatro habilidades y que las trampas se mantienen acotadas. Aproximadamente 2,25 s de pared para ese test con assertions/snapshots en la ejecución de cierre; no representa FPS ni un benchmark puro de step.

### Navegador

Se conservaron cuatro pruebas de controles/cámara, presets y estados físicos, menú 0–3 bots y respawn. La quinta comprueba chorro con clic izquierdo, vómito con clic derecho, Q, Shift, HUD, preparación, cooldowns, trampa visible en debug y limpieza al reiniciar. No se registraron excepciones JavaScript ni canvases duplicados. Se revisaron capturas 1440 × 900: `test-results/h3-channel.png` y `test-results/h3-combat.png`.

No hay garantía de 60 FPS; el panel muestra las métricas del navegador real. La oclusión por muros se verifica mediante fixtures físicos en Node; el escenario visible sigue siendo la plataforma plana de entrenamiento, sin arena vertical H4.

## Pendiente humano

Elegir tres bots y probar las cuatro habilidades, su claridad visual, apuntado, respuesta del dash y cuánto tiempo se pierde en derribos/aturdimientos. Comprobar la nueva combinación de cámara con botón central o Alt + izquierdo. Ajustar con F2 si es necesario; todavía no es balance aceptado.

Los tests automatizados no se atribuyen a un playtest humano. Sin buffs, lanzamiento de trampas, fluidos físicos, puntuación, ronda final, arena vertical ni online. H4 requiere autorización posterior.

## Revisión visual del orine — 2026-12-28

El usuario pidió que el chorro pareciera un fluido dinámico con caída y autorizó una aproximación balística ligera, inspirada visualmente en líquido continuo. Rama fix/h3-liquid-stream. Es una revisión visual de H3, sin avanzar a H4/H7 ni cambiar el empuje, alcance lógico, cooldown o reglas de impacto del combate.

Se sustituye el cilindro recto por paquetes de líquido con posición y velocidad propias a 120 Hz. Los paquetes ya emitidos conservan su trayectoria al girar el personaje. Cerca de la salida se conectan parcelas adyacentes mediante una superficie instanciada; más lejos se fragmenta en gotas con variación de presión/grosor. Gravedad, arco, inercia parcial del emisor y salpicaduras son cosméticos y no escriben en la simulación Rapier.

Configuración visual en apps/client/src/rendering/liquid/model.ts: pool global de 1.536 partículas, emisión de 190 paquetes/s por emisor, gravedad 13,5 m/s², velocidad base 7,8 m/s a alcance de 4 m, elevación inicial 2,4 m/s, radio base 0,018 m y vida máxima 1,35 s. Cada impacto del flujo principal genera cuatro gotas secundarias con vida de 0,14–0,31 s; las secundarias no vuelven a generar salpicaduras. El radio se varía suavemente y las gotas se afinan al expirar. No hay charcos persistentes ni nuevas trampas.

Render: dos InstancedMesh compartidos (gotas y conexiones), geometrías/material reutilizados, brillo/clearcoat y transparencia sin pases de transmisión/refracción de pantalla. El pool y las conexiones tienen límites fijos; no se crea un Mesh ni un rigidbody por gota. Pausa y menú envían delta visual cero; reset/respawn limpian los emisores correspondientes y la salida de escena libera buffers/geometrías/material.

Contactos visuales: plano de plataforma limitado a sus bordes y cápsulas aproximadas de torso de otros personajes, excluyendo al emisor. LiquidCollision admite también mallas estáticas explícitas y se comprobó con un muro Three.js real en test; el escenario actual sigue sin muros visibles. Las gotas fuera de la plataforma caen hasta expirar. Esto no es un solver SPH/PBF de presión/volumen ni promete refracción óptica de RealFlow. La trayectoria cosmética con caída no redefine la traza horizontal autoritativa del combate.

Verificación: lint, typecheck y build correctos. 41 tests en nueve archivos; cinco regresiones nuevas de balística/inercia al girar, emisión a 60/144 Hz, límite de pool y pausa, salpicaduras/drenaje, contactos con suelo/cápsula/muro y recursos de render. La suite mantiene las 36 pruebas de combate/física anteriores. Se ejecutaron las seis pruebas Chromium y se repitió el caso visual después de afinar radio/transparencia; sin excepciones de página ni errores de shaders. La prueba nueva mantiene E, gira cámara/apuntado, suelta, espera drenaje y reinicia.

Se inspeccionaron capturas 1440 × 900: test-results/h3-liquid-arc.png, h3-liquid-turn.png y h3-liquid-drained.png. El arco y la estela son visibles; se redujo el radio de 0,026 a 0,018 m y opacidad de 0,87 a 0,58 tras la primera inspección para afinar el acabado. No se afirma un benchmark de 60 FPS. Build con advertencia conocida de bundle compat/WASM (5.181,42 kB / 1.898,79 kB gzip).

Pendiente nueva revisión visual del usuario. No se añadieron dependencias, cuerpos Rapier, assets externos, commits ni publicación.

## Revisión visual del vómito (2026-12-28)

El usuario aprobó el aspecto del orine y pidió dar el mismo tratamiento al vómito. Rama fix/h3-vomit-effects. Se reemplaza el abanico plano por una ráfaga de 0,36 s desde la boca, con centro denso, grumos verdes/ocres, filamentos cortos, caída, salpicaduras y manchas irregulares que expiran en 1,1 s. Son efectos cosméticos: no cambian cono, preparación, stun, alcance ni cooldown.

VomitView reutiliza LiquidModel con un pool independiente de 1.280 partículas, emisión de 400 paquetes/s modulada en pulsos, gravedad 16 m/s², velocidad base 10,5 m/s, elevación 1 m/s, radio 0,044 m y vida máxima 1,15 s. Tres InstancedMesh agrupan grumos, hilos y hasta 96 manchas. Las gotas secundarias no generan más salpicaduras. Pausa congela el efecto; reset, generaciones de vida y dispose limpian estado y recursos. No hay cuerpos adicionales, charcos de gameplay ni simulación SPH.

Se añaden regresiones de compatibilidad del perfil neutro del orine, consumo único del evento de vómito, pausa, drenaje, reset, cuatro emisores simultáneos, límites y liberación GPU. Se revisaron las capturas h3-vomit-burst.png y h3-vomit-splats.png; el caso Chromium también captura h3-vomit-drained.png. La aprobación visual del vómito queda pendiente del usuario. Sin dependencias, assets externos, commits, publicación ni avance a H4.

Verificación final: npm run lint, npm run typecheck, npm test (44 tests en nueve archivos), npm run build y npm run test:e2e (siete pruebas Chromium) correctos. Persiste la advertencia conocida del bundle compat/WASM: 5.208,89 kB / 1.906,45 kB gzip. Las pruebas automatizadas no sustituyen el playtest humano ni acreditan un benchmark de FPS.

### Revisión tubular y restos de comida

A petición posterior del usuario, la salida usa sección circular (dispersión 0,11 rad) y enlaces de radio 1,1 veces el de la parcela hasta 0,28 s. Se elimina el abanico horizontal cosmético, conservando el cono de impacto autoritativo. FoodModel añade hasta 192 trozos con gravedad, giro, restitución 0,36, amortiguación horizontal 0,48 y reposo. Vida 4,5 s con reducción durante los últimos 0,8 s. Caen al vacío fuera de la plataforma y no crean cuerpos ni fuerzas de combate.

Pruebas nuevas verifican sección con profundidad en ambos ejes, rebotes ascendentes, reposo, pausa, expiración, límites, limpieza por dueño y caída fuera del borde. La prueba de vista verifica persistencia y drenaje de comida, reset y liberación de las cuatro geometrías. Pasan 47 tests en diez archivos. Se ejecutan los dos casos Chromium pertinentes (orine y vómito), ambos correctos; se inspeccionan h3-vomit-burst.png y h3-vomit-food-resting.png, además del drenaje. Build y tipos correctos; advertencia conocida de bundle: 5.211,67 kB / 1.907,31 kB gzip. La revisión visual del usuario sigue pendiente.
