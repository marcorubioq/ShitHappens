# H1 — verificación y mediciones (2026-12-28)

Estado: implementado localmente en `feat/h1-physics-lab`; pendiente de playtest y aceptación del usuario. H0 se aceptó tras revisión visual. H1 fue autorizado mediante «dale inicia sig paso». No se ha realizado commit, push, merge ni publicación.

## Pruebas ejecutadas

Node 24.24.0 LTS, npm 11.16.0, Windows; también se ejecutaron las pruebas durante el desarrollo con Node 26.3.1. No se modificó el runtime global ni las dependencias del proyecto.

- `npm run lint`: ESLint y Prettier correctos.
- `npm run typecheck`: correcto, incluido chequeo separado de simulation sin DOM.
- `npm test`: 14 tests correctos en tres archivos, con Rapier WASM real. Incluyen cinco regresiones de H0, salto/contactos, secuencias duplicadas, validación, aceleración, inercia, conservación del impacto, estados, recuperación, caída y comparación de ragdolls.
- `npm run build`: correcto; advertencia de chunk grande por compat/WASM (5.125,76 kB, gzip 1.882,18 kB).
- `npm run test:e2e`: dos pruebas Chromium contra build de producción. Movimiento antes y después de orbitar cámara; salto único al mantener Espacio; pausa/reinicio; impacto y retorno a pie; edición F2; colliders; presets inválidos; cambio pasivo/activo/híbrido; liberación de teclas por blur. Las pruebas exigen ausencia de excepciones JavaScript y un único canvas tras reemplazar configuración.
- CI de GitHub configurada, sin ejecución remota. Sin cambios de dependencias: instalación reproducible validada con `npm ci` en H0.

## Respuesta con valores por defecto

Medido con `npm test -- --reporter=verbose --silent=false` en Node LTS. Son tiempos de simulación a 60 Hz, no tiempos de pared ni valoración de sensación.

| Medida                                        | Resultado observado |
| --------------------------------------------- | ------------------- |
| Llegar a 4,5 m/s (90 % del objetivo de 5 m/s) | 0,833 s             |
| Frenar desde la marcha hasta menos de 0,1 m/s | 0,383 s             |
| Distancia de frenado                          | 0,592 m             |
| Elevación del centro en salto                 | 1,435 m             |

La altura objetivo es 1,5 m; las pérdidas proceden de amortiguación y acoplamiento físico de extremidades. El impulso de salto tiene en cuenta masa del torso más cuatro cuerpos de 1 kg. El test de impacto aplica +360 N·s en X y ordena moverse en dirección opuesta: después del siguiente tick debe conservar más del 80 % de la velocidad previa. No se asigna velocidad para locomoción.

## Comparación de ragdolls

Por modo: 1.800 ticks (30 s simulados), cinco ciclos de 360 ticks, reinicio al inicio de cada ciclo, impacto de (100,80,0) N·s y torque (0,0,−20) N·m·s en el tick 120. Se revisan posiciones, rotaciones y velocidades finitas de los cinco cuerpos, cuatro articulaciones constantes, error de anclaje menor de 0,15 m y velocidad del torso menor de 30 m/s.

| Modo                | Máximo error de anclaje | Máxima velocidad del torso | Ticks derribado / 1.800 |
| ------------------- | ----------------------- | -------------------------- | ----------------------- |
| Híbrido             | 0,05644 m               | 4,928 m/s                  | 1.070                   |
| Pasivo              | 0,05869 m               | 4,928 m/s                  | 880                     |
| Activo experimental | 0,05417 m               | 4,928 m/s                  | 800                     |

Los tres pasan este protocolo. Los tiempos de pared de estos tests incluyen assertions y snapshots, por lo que no se presentan como coste puro de la simulación ni como ranking de rendimiento. No se presupone determinismo entre plataformas.

El torso sigue siendo una cápsula dinámica en los tres modos. Pasivo deja libres las bisagras dentro de sus límites; en derribo también se suprime el torque del torso. Híbrido desactiva los motores secundarios durante el derribo y los reactiva durante recuperación. Activo conserva motores y un torque suave en extremidades durante el derribo. El experimento no falló numéricamente con estos valores; se mantiene híbrido por defecto porque esta prueba de cuatro bisagras no demuestra ventaja de sensación ni estabilidad de un humanoide completo.

## Navegador y rendimiento observado

Se revisaron las capturas del laboratorio y panel a 1440 × 900. Las mediciones del panel se calculan con RAF y `performance.now()` en ventanas de aproximadamente 0,5 s; coste de step excluye render y snapshots de UI. Chromium headless es un entorno de automatización y no equivale al playtest en RTX 2070 / Ryzen 3700X.

La captura de una ejecución intermedia mostró 30 FPS, 33,33 ms/frame y 0,117 ms/step. Es una muestra observada, no un promedio de sesión ni una promesa de 60 FPS. La ejecución de cierre mostró 31 FPS, 32,29 ms/frame y 0,126 ms/step, registrados con el prefijo `Observed H1 Chromium metrics`.

## Correcciones durante H1

- El primer equilibrio (180 N·m, máximo 160 N·m) no vencía el momento gravitatorio del cuerpo tumbado: recuperación atascada. Se ajustó a 360 N·m, amortiguación angular del controlador 60 N·m·s y límite 360 N·m; las pruebas de recuperación y movimiento pasaron con esos valores.
- Se conservó el tratamiento del delta RAF no negativo de H0, también después de reinicio o aplicación de parámetros.
- La primera prueba del panel usó un selector ambiguo: los elementos `output` también tienen rol status. Se acotó al panel sin modificar comportamiento de producto.

## Pendientes humanos y límites

Revisar sensación de WASD, inercia, salto, cámara e impacto con `npm run dev`. Verificar si el equilibrio resulta demasiado rígido, si el frenado se siente natural y si los derribos son legibles. El usuario todavía no ha realizado este playtest H1; la aprobación visual de H0 no se atribuye a H1.

El laboratorio no tiene techos ni obstáculos: la recuperación solo se valida en suelo libre y estable; las comprobaciones de espacio en arenas complejas deberán ampliarse con esas geometrías. No hay animación de marcha, cuerpo blando real, bots, habilidades, salas ni puntuación. El modo activo no se considera arte final ni una solución completa de ragdoll.

Siguiente hito posible: H2, exclusivamente tras aceptar H1 y autorizar el siguiente paso.

## Ajuste de giros y salto tras playtest (2026-12-28)

Feedback del usuario: giros extraños y salto demasiado flotante. H1 sigue pendiente de aceptación tras este ajuste; no se avanza a H2.

El render ya no aplica un yaw local adicional a cara y torso. El torso físico gira por torque PD acotado hacia la dirección de movimiento, tomando el ángulo más corto; las cuatro extremidades siguen mediante sus articulaciones. No se asignan rotaciones ni velocidades para girar. Control de giro: fuerza 90 N·m/rad, amortiguación 28 N·m·s/rad, límite 90 N·m. Durante la prioridad del impacto y estados de derribo/recuperación se conserva la respuesta externa.

Salto objetivo reducido de 1,5 a 1,1 m. Gravedad efectiva ×1,4 únicamente durante un salto voluntario, mediante fuerzas coherentes en torso y extremidades; el impulso inicial tiene en cuenta esa gravedad. Aterrizar, reiniciar o recibir un impacto desactiva esta asistencia. La gravedad global y los vuelos producidos por impactos mantienen su trayectoria original.

| Medida                             | Antes   | Ajustado |
| ---------------------------------- | ------- | -------- |
| Tiempo de salto hasta suelo válido | 1,067 s | 0,783 s  |
| Elevación del centro               | 1,435 m | 1,060 m  |
| Tiempo hasta 90 % de velocidad     | 0,833 s | 0,817 s  |
| Distancia de frenado               | 0,592 m | 0,591 m  |

Mediciones con Rapier WASM a 60 Hz; tiempo de simulación, no de pared. Aproximadamente 27 % menos tiempo en el aire. Nueva regresión de giro: pasar de +170° a −170° recorre 20,83° y mantiene las extremidades orientadas con el torso, sin derribo. El cuerpo conserva inclinación física al desplazarse; no se bloquean sus rotaciones.

El panel F2 expone rapidez del salto, respuesta, freno y torque máximo de giro. Los presets versión 1 anteriores siguen siendo válidos: los cuatro nuevos campos son aditivos y reciben sus valores por defecto si faltan; las demás claves siguen siendo obligatorias y se rechazan claves desconocidas.

Verificación de cierre: tipos y build correctos; suite ampliada a 16 tests. Incluye comparación de saltos anterior/ajustado, vuelo de impacto independiente de la asistencia, giro por el ángulo corto y compatibilidad con presets anteriores. Se conservan las regresiones de impactos, salto único, recuperación y articulaciones. Las pruebas Chromium siguen cubriendo movimiento/cámara, salto, impacto, modos y panel. Build con la advertencia ya conocida de compat/WASM (5.126,78 kB; 1.882,46 kB gzip).

## Revisión de temblor al avanzar (2026-12-28)

El usuario detectó pequeños tirones al avanzar tras el ajuste de giro. Se inspeccionó la física durante 120 ticks de avance, después de asentar el personaje. En los ticks 41–119 se observaron: variación vertical máxima de 0,000620 m por tick, cambio de inclinación máximo de 0,00417 rad, cambio de velocidad horizontal máximo de 0,0141 m/s por tick y cero alternancias de contacto de suelo. Esta traza no muestra una sacudida física grande; no demuestra por sí sola la causa de toda vibración percibida.

Se detectó una discontinuidad de presentación: la malla recibía el último tick de física a 60 Hz directamente y la cámara se suavizaba por separado cada frame. Ahora se guardan los dos últimos snapshots y se interpolan posiciones, velocidades visuales y rotaciones de torso y extremidades (slerp de quaternions). La cámara consume esa misma posición interpolada. Los cálculos son exclusivamente visuales; no se modifican fuerzas, gravedad, giro, salto ni impactos.

El acumulador expone su fracción residual. La presentación añade como máximo un tick de latencia (16,7 ms a 60 Hz), y se sincroniza explícitamente tras reset, pausa/reanudación, cambio de configuración y visibilidad de pestaña para no interpolar desde posiciones anteriores. El panel y colliders siguen consultando la física real; las líneas de debug pueden adelantarse hasta un tick a la malla interpolada.

Nueva regresión sintética: cuerpo a 5 m/s, física 60 Hz y render 144 Hz. La presentación directa tiene 84 frames sin desplazamiento por segundo y saltos de 0,0833 m en los demás; con interpolación cada frame, tras arrancar, avanza 0,03472 m de forma uniforme. Otra prueba verifica el arco corto de rotación, coherencia de torso/extremidades, snapshots inmutables y reset sin arrastre de estado anterior.

Suite de cierre ampliada a 18 tests en cuatro archivos. Lint, tipos y build correctos; se mantienen las dos regresiones Chromium. No es una medición de FPS en un monitor de 144 Hz: el protocolo de 144 Hz es un test numérico reproducible. Pendiente que el usuario vuelva a comprobar visualmente el movimiento en su navegador.

## Aceptación posterior de H1 (2026-12-28)

El usuario confirmó «se sienten mejor, vamos con lo siguiente», aceptando H1 tras los ajustes y autorizando H2. Las menciones anteriores de revisión pendiente reflejan el estado histórico de cada entrega. La aceptación de H1 no acepta automáticamente H2.
