# Registro de decisiones — estado inicial

| ID  | Decisión                                      | Razón / alternativa                                               | Estado                            |
| --- | --------------------------------------------- | ----------------------------------------------------------------- | --------------------------------- |
| D01 | Web nativa, no Unity WebGL                    | Acceso por enlace e iteración; riesgo de físicas complejas        | Elegida para prototipo            |
| D02 | Three.js directo + Rapier WASM                | Control explícito de render y simulación; React solo HUD          | Propuesta, validar H0             |
| D03 | Simulación compartida y servidor autoritativo | Mismas reglas local y online; no confiar en cliente               | Elegida                           |
| D04 | Bots en H2                                    | Playtest sin amigos ni backend                                    | Elegida                           |
| D05 | Ragdoll híbrido incremental                   | Soft body real y active ragdoll completo elevan coste y riesgo    | Validar H1                        |
| D06 | Eliminación por caída, no HP                  | Posicionamiento y fuerzas son el núcleo                           | Elegida para MVP                  |
| D07 | Sin buffs ni autos                            | Validar mecánicas básicas antes de ampliar                        | Elegida                           |
| D08 | Cámara tercera persona elevada                | Facilitar humor visual y lectura; puede requerir oclusión         | Provisional                       |
| D09 | Tres niveles y tres obstáculos                | Blockout reducido con diversidad física                           | Provisional                       |
| D10 | Colyseus en H5                                | Salas y transporte; no resuelve por sí mismo predicción o ragdoll | Propuesta, validar compatibilidad |

## Riesgos principales

- Active ragdoll inestable o caro: evaluar joints limitados, híbrido, visual-only secundarios.
- Desincronización online: servidor autoritativo, snapshots, interpolación y prueba temprana Node; mini spike de red opcional si el usuario lo aprueba antes de H5.
- Movimiento que neutraliza impactos: pruebas de fuerzas externas y tuning de control.
- Arena con zonas inaccesibles para bots: grafo manual y rutas alternativas.
- Rendimiento: medir en PC objetivo; no afirmar 60 FPS sin evidencia.
- Nombre comercial: verificar disponibilidad y marcas antes de publicar; no se ha realizado esa verificación.

Añadir fecha, contexto, opciones, decisión y consecuencias a nuevas entradas. No reescribir decisiones aprobadas silenciosamente.

## D11 — Fundamentos H0 (2026-12-28)

Se valida D02 con Three.js 0.188.0 y Rapier 0.21.0. Se elige `@dimforge/rapier3d-compat` para inicializar el mismo WASM en Node y navegador sin adaptadores distintos. Coste: bundle inicial grande (≈1,87 MB gzip), registrado para optimización posterior.

Node 24.24.0 LTS es la referencia de CI; el runtime instalado Node 26.3.1 también pasa las verificaciones locales. No se modifica la instalación global. TypeScript 6.0.3 se elige por compatibilidad explícita con typescript-eslint 8.77.0 (<6.1); no se fuerza la resolución de peers.

Se añade CCD y soft CCD predictivo de 0,5 m tras medir penetración transitoria excesiva en la caída inicial. No se aumentan iteraciones del solver sin necesidad. Este tuning solo valida el cubo de H0; H1 debe volver a medir para el personaje.

Los workspaces internos exportan fuente TypeScript para bundler y tests; empaquetado de servidor diferido hasta que exista un servidor en H5. La API de simulación queda mínima: no se añaden inputs, bots ni eventos vacíos que no usa H0.

## D12 — Physics Lab H1 (2026-12-28)

Se conserva torso/cápsula dinámico con fuerzas acotadas, control aéreo reducido y menor autoridad de locomoción durante impactos. El salto aplica impulso de energía objetivo y no reescribe velocidad. Se elige equilibrio por torque sin bloqueo de rotación; derribo lo desactiva temporalmente. El equilibrio inicial resultó insuficiente para levantarse: pruebas reales motivan 360 N·m de resorte/límite y damping 60 N·m·s.

Ragdoll incremental: cuatro bisagras de extremidades ligeras (1 kg) con límites ±1,2 rad. Se compararon pasivo, híbrido y activo con 1.800 ticks por modo y cinco impactos. Los tres pasaron el protocolo acotado; no se declara fracaso del experimento activo ni validación de humanoide completo. Híbrido permanece por defecto hasta playtest humano. No se crean colliders duplicados ni soft bodies.

Cámara orbital por arrastre y rueda: permite probar tercera persona sin exigir pointer lock en H1. No hay obstáculos que requieran un sistema de oclusión aún. El panel muestra métricas medidas, no objetivos presentados como resultados; presets versionados se aplican exclusivamente al laboratorio local y reconstruyen sus recursos. Protocolo y resultados en H1_VALIDATION.md.

## D13 — Giro coordinado y salto más ágil (2026-12-28)

El feedback humano detectó giros extraños y demasiado tiempo de vuelo. Se elimina el yaw visual relativo que descoordinaba cara y extremidades. Ahora el torso físico orienta todo el conjunto mediante torque PD acotado y recorrido angular corto, manteniendo impactos y ragdoll.

Se reduce el objetivo de salto a 1,1 m y se añade gravedad efectiva configurable ×1,4 solo para salto voluntario. Se eligen fuerzas por cuerpo en vez de cambiar el paso temporal, la gravedad global o asignar velocidades durante el vuelo. Las trayectorias externas conservan la gravedad original. Los cuatro parámetros nuevos son aditivos en presets v1 para mantener compatibilidad. No cambia el alcance de H1.

## D14 — Interpolación visual del Physics Lab (2026-12-28)

Tras feedback de temblor al avanzar, se añade interpolación entre snapshots de física y se comparte esa pose con la cámara. Se conserva la simulación a 60 Hz y se acepta un tick de latencia visual para evitar presentación escalonada entre frecuencias de render y física. Los resets vacían el historial. La evidencia y los límites del diagnóstico quedan en H1_VALIDATION.md; la revisión visual humana continúa pendiente.

## D15 — Sesión local y bots H2 (2026-12-28)

Se extrae un ciclo de preparación/finalización del controlador de H1 para integrar varios personajes en un solo mundo. Se conserva el controlador y la suite H1 para evitar reglas duplicadas y pérdida de sensación aceptada. La sesión es dueña del reloj y del mundo; cada actor se prepara antes de un único world.step.

Se elige IA simple con snapshots y PlayerInput, muestreo nominal 8 Hz, cola de reacción, objetivo cercano, rodeo, separación y consultas de suelo. No requiere dependencias ni backend; no se añade grafo antes de existir una arena que lo necesite. La semilla controla desempate de lado de rodeo, sin garantías de determinismo Rapier entre plataformas.

Se usan grupos de colisión por personaje para permitir choques entre actores y excluir autocolisión del ragdoll. Respawn reutiliza cuerpos y anula historial visual mediante generación de vida; selección de punto valida suelo y separación. Se verifican cuatro participantes durante 180 s simulados, además de respawn individual y contacto real entre torsos. El playtest humano queda pendiente de revisión, no se atribuye a la automatización.

## D16 — Combate compartido H3 (2026-12-28)

Se añade CombatSystem independiente de UI para aplicar las mismas restricciones a humano y bots. Fuerza continua del chorro se aplica después de preparar locomoción para no ser borrada. Vómito usa cono y raycast con inmunidad posterior al stun; trampas son datos acotados por dueño y consumibles, no rigidbodies; dash usa impulso y CCD.

Para separar apuntado/disparo y cámara, botón izquierdo canaliza, derecho vomita, y cámara usa botón central o Alt + izquierdo. Se mantienen alternativas E/V y HUD pulsable. Las señales son geometrías procedurales silenciosas, no fluidos ni partículas físicas. Se registra configuración con unidades y se valida antes de recrear la sesión local.

El dash inicial de 10 m/s superaba la distancia objetivo (≈5,5 m hasta frenar). Una medición con 8 m/s dio 4,042 m desde reposo en suelo libre; se adopta ese valor y una regresión de distancia. Spawn ahora descarta trampas enemigas cercanas. No se inicia arena H4 ni online, y el balance humano permanece pendiente.

## D17 — Aproximación de líquido en tiempo real (2026-12-28)

El usuario autorizó líquido visual balístico con caída y salpicaduras para el orine. Se elige pool CPU limitado con superficie conectada y gotas instanciadas, conservando historia de emisión, para equilibrar continuidad visual y coste en WebGL2. No se implementa SPH/PBF, presión, volumen conservado ni refracción de pantalla. Las partículas no intervienen en fuerzas/colisiones de gameplay; Rapier y las cuatro habilidades conservan sus reglas.

Pausa y menú congelan el delta del efecto para no seguir emitiendo al detener simulación. Gen de vida limpia gotas antiguas, y los slots reutilizados verifican serial antes de conectar geometría. El acabado se afina tras inspección visual y se documenta como prototipo, pendiente de revisión humana.

## D18 — Vómito viscoso sobre el modelo balístico (2026-12-28)

Tras aprobar el orine, el usuario pide un vómito más desagradable. Se reutiliza el modelo visual con perfil independiente: ráfaga concentrada, grumos de colores, hilos y manchas efímeras. Se evitan nuevos cuerpos físicos y un solver volumétrico; las tres instancias compartidas y los pools limitan coste y memoria. No cambia la autoridad del combate ni el acabado del orine. La revisión humana del vómito sigue pendiente.

El usuario pide corregir el abanico plano y conservar restos que reboten. Se sustituye el abanico cosmético por sección circular estrecha y se separa la comida del líquido: su reposo y vida de 4,5 s requieren un pool propio con rebote/fricción. Son consultas de suelo simples sin nuevos cuerpos Rapier; un cuarto mesh instanciado limita el coste. No se cambia el cono autoritativo de combate.

## D19 — Laboratorio de peo independiente (2026-12-28)

El usuario solicita expresamente un nuevo laboratorio con plataformas/objetos, sin modificar el vómito. Se crea una entrada independiente ?lab=fart y un mundo local que reutiliza CharacterSimulation. Las plataformas son fixtures de esta prueba, no un avance a arena H4. FartAbility publica eventos; FartVFX recibe sockets/disparos sin importar la física. El peo del combate normal mantiene su configuración previa.

Se eligen billboards procedurales instanciados y pools limitados en lugar de un solver de gas volumétrico. Ondas de torus y líneas aportan impacto/velocidad; un resorte visual separado produce compresión y recuperación. La distorsión se implementa como pase opcional apagado por defecto. El impulso único, cooldown, carga aérea, CCD y presupuestos de velocidad previenen acumulación ilimitada sin asignaciones de velocidad. Presets JSON completos y validados se aplican en vivo. Ver FART_VFX_LAB.md para límites y pruebas.

## D20 — Arena por datos y bordes vulnerables (2026-12-28)

H4 autorizado. Se mantiene la plataforma plana como escenario de entrenamiento y se añade arena vertical por defecto. Geometría, spawns, peligros y grafo residen en shared para que render/física coincidan. Los pequeños descansos de las rampas permiten una subida física sin escalar un labio vertical; la navegación distingue pisos superpuestos. Los KOs se resuelven por kill plane y se atribuyen al último impacto efectivo de la misma vida durante seis segundos, sin iniciar el ciclo de partida de H6.

El usuario solicita quedar colgado y poder subir después de tres segundos, sin cuenta atrás. Se elige soporte físico temporal con articulación y subida por impulsos, separado de manos visuales. Los tres ataques solicitados pueden golpear el agarre y soltarlo; caca sigue siendo trampa. Tras soltarse se bloquea brevemente el reagarre para conservar el efecto del ataque. Las configuraciones de impulso permanecen fuera de la interfaz normal, disponibles en herramientas de desarrollo. H5 y publicación requieren autorización posterior.

## D21 — Cámara de persecución por intención y carrera más ágil

El usuario autoriza una cámara detrás y más velocidad. Se sigue la dirección elegida al moverse, evitando copiar el bamboleo físico o el apuntado en reposo. Se fija el marco de movimiento por combinación de teclas para evitar que el seguimiento automático transforme un strafe en círculos. Se conserva mirada manual y se añade recentrado C/botón. Ante oclusión se desvanece el terreno en vez de acercar la cámara de golpe; materiales restaurados al salir.

Se suben velocidad/aceleración a 6,5 m/s y 30 m/s², con respuesta 7 s⁻¹; se mantiene locomoción por fuerza, límites compartidos con bots y prioridad de impactos. El balance nuevo se mide y se repiten rutas, peligros y estabilidad. El desenlace de una pelea de bots no se usa como requisito de que un bot específico llegue a la cima; esa capacidad conserva su prueba física aislada. H4 sigue pendiente de playtest.

## D22 — Cámara manual y habilidades de teclado

El giro automático de 180° al retroceder resulta incómodo para el usuario. Tras revisar referencias, elige órbita con botón derecho y corrige su propuesta de acciones a Q/E/R/Shift. Se elimina la autorrotación, no solo su velocidad: yaw cambia por ratón, petición C o reset/respawn. Se mantiene seguimiento de posición/altura y transparencia de obstáculos. El ratón apunta al soltar derecho, y no dispara habilidades. R se reserva a trampa; reinicio mediante interfaz. WASD conserva todas sus direcciones. No cambian física, velocidad ni hitos.

Antes de cerrar, el usuario propone seleccionar Q/E/R y ejecutar con izquierdo. Se adopta selección local visible y clic de uso: canal mantenido para orine, pulsación única para vómito/trampa; Shift inmediato. Sin selección inicial no se dispara. Esto mantiene libre el botón derecho para cámara y no mezcla selección con consumo de cooldown. La corrección sustituye la propuesta transitoria de habilidades solo de teclado.

## D23 — Más espacio y huecos reales, sin rampas

El usuario pide quitar la rampa, ampliar y añadir agujeros interiores. Se elige una base de 32 × 32 m con cuatro huecos y corredores, retirando ambas rampas/descansos. Se conservan alturas y agarre; salto/agarre da acceso sin añadir escaleras ni teletransporte. Un suelo continuo invisible invalidaría las caídas, por lo que render, colliders, consultas de altura, navegación y partículas usan la misma definición de tramos sólidos. El escenario plano/laboratorio independiente se conservan.

Los bots prueban direcciones transitables al evitar un obstáculo: dirigirse siempre al centro ya no es seguro. Los spawns exigen margen de suelo. Se reemplazan regresiones específicas de rampas eliminadas por pruebas de vacío real, caída, acceso por salto/agarre y respawn. H4 continúa pendiente de revisión humana; H5 no iniciado.

## D24 — Modo de interfaz reducida

El usuario solicita ocultar la UI excepto habilidades. Se adopta H y un botón visible, manteniendo CombatHud funcional y un control pequeño de restauración. El menú permanece accesible con Escape. Es una preferencia local de presentación, sin persistencia entre recargas ni cambios físicos; los formularios conservan su entrada de texto. H4 sigue pendiente de revisión humana.

## D25: Torpeza con peso

El usuario pide torpeza sin sensación espacial. Se aumenta gravedad de -9,81 a -16 m/s², reduciendo aceleración de 30 a 24 y control aéreo de 0,2 a 0,1; velocidad 6,5 m/s conservada. Se compensa equilibrio por carga gravitatoria para evitar que el ragdoll quede tumbado. Fricción y damping mantienen valores anteriores: aumentar fricción perjudicaba recuperación. Subida y trampolín conservan altura mediante impulsos, sin teletransporte. H4 pendiente de playtest humano.

## D26: intención clara conservando peso

El usuario autoriza comenzar por movimiento y salto. Se aumenta la respuesta hacia velocidad objetivo a 9 s⁻¹ y el límite de frenado al invertir a ×1,25; no se aumenta velocidad máxima ni control aéreo. Se añaden márgenes de 100 ms tras borde y 120 ms antes de aterrizar, consumidos una sola vez. Un impulso externo cancela memoria para que no se convierta en salto asistido accidental. Los parámetros se comparten con bots y se exponen en debug. Aterrizaje visual, apuntado y cámara quedan para revisión posterior; no se avanza a H5.
