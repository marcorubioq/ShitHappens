# H2 — bots locales: verificación (2026-12-28)

Estado: implementado en `feat/h2-local-bots`, pendiente de playtest y aceptación humana. El usuario aceptó H1 y autorizó H2 con «se sienten mejor, vamos con lo siguiente». No se ha realizado commit, push, merge ni publicación. H3 no iniciado.

## Entrega

- Menú Entrenamiento con 0–3 bots, reacción, agresividad y semilla configurables; sin backend.
- Un solo mundo Rapier compartido. Humanos y bots envían `PlayerInput` al mismo controlador físico. Masa, velocidad, fuerzas, salto, equilibrio, recuperación y ragdoll usan la misma configuración.
- BotBrain: Chase, Orbit, AvoidEdge, Recover, Idle y Respawning. Persigue el objetivo vivo más cercano, mantiene separación, rodea a corta distancia y vuelve hacia el centro al prever un borde o detectar falta de suelo.
- Un kill plane Y=−8 m activa cuenta atrás de 3 s y respawn de humano/bots en un punto libre. Respawn limpia velocidades, fuerzas, estado, input, temporizadores y pose de extremidades; no crea cuerpos ni articulaciones.
- Cada participante tiene color, ID y generación de vida. La interpolación visual se reinicia al cambiar de generación, evitando atravesar visualmente la arena desde el vacío.
- Escape/Menú permite elegir otra cantidad de bots. R/Reiniciar reinicia todo el entrenamiento. El panel F2 muestra estados y objetivos de IA y permite ajustar su comportamiento y reiniciar.

## Arquitectura y límites de autoridad

CharacterSimulation conserva el controlador de H1. Su API standalone `step` sigue siendo usada por las regresiones; dentro de LocalGameSession se separa preparar fuerzas, avanzar una vez el mundo y finalizar estados. Así cuatro participantes no aceleran el reloj cuatro veces. La sesión es dueña del mundo; los personajes compartidos no liberan ese mundo individualmente. Al cambiar sesión/configuración se liberan mundo, mallas, geometrías, materiales y listeners anteriores.

Los grupos de colisión excluyen todas las piezas del propio personaje pero permiten contacto con suelo y otros participantes. No se usan teletransportes ni asignación de velocidad para IA; reposicionar solo ocurre en reset/respawn explícito.

La IA se muestrea a 8 Hz nominales, cuantizados a un intervalo de 8 ticks a 60 Hz (7,5 Hz efectivos con los valores por defecto). Una cola retarda sus decisiones según reacción (0,2 s por defecto); la salida mantenida se convierte en un input de secuencia nueva por tick. Se descartan órdenes pendientes durante derribo/recuperación. La semilla cambia el lado de rodeo de forma reproducible; no se supone determinismo entre plataformas.

Evasión de bordes: margen 2,2 m, proyección de velocidad a 0,4 s y raycast de suelo a 1,2 m en la dirección deseada. La plataforma de H2 es plana y sin obstáculos. No se implementa navegación de varias alturas ni rutas de la arena H4.

Los puntos de aparición usan centro y posiciones interiores a 40 % del semiancho de plataforma. Se elige el punto con más separación de participantes vivos, comprobando suelo y al menos max(2 m, dos semilongitudes de cápsula + 0,6 m). Si ninguno es válido, se espera. Los candidatos iniciales están separados y dentro del suelo.

## Pruebas ejecutadas

Referencia de cierre: Node 24.24.0 LTS, npm 11.16.0, Windows; se ejecutó también durante desarrollo con Node 26.3.1. H2 no añade dependencias ni modifica lockfile.

| Comando             | Resultado                                          |
| ------------------- | -------------------------------------------------- |
| `npm run lint`      | Correcto: ESLint y Prettier                        |
| `npm run typecheck` | Correcto, incluida simulación sin DOM              |
| `npm test`          | 28 tests correctos en siete archivos               |
| `npm run build`     | Correcto; aviso conocido de bundle compat/WASM     |
| `npm run test:e2e`  | Cuatro pruebas Chromium contra build de producción |

La build de cierre tiene un chunk de 5.140,85 kB / 1.886,72 kB gzip. La CI está configurada pero no se ha ejecutado remotamente porque no se publicó ningún cambio.

### Protocolo de 180 segundos simulados

`npm test -- --reporter=verbose --silent=false` ejecuta 10.800 ticks a 1/60 s: un input humano programado y tres bots, semilla 2026. El humano alterna cruces, desplazamiento lateral y salto; el protocolo aplica periódicamente un impacto debug a Bot 1 para ejercitar recuperación. No es un playtest humano ni tres minutos de pared.

Resultados de cierre:

- 180 s simulados completados; aproximadamente 4,42 s de pared para ese test, incluyendo assertions y snapshots. No se presenta como coste puro del step ni como FPS del juego.
- Los tres bots pasaron por Chase; se observaron Recover y respawn.
- 16 caídas acumuladas entre los participantes durante el recorrido programado; el test fuerza al humano a cruzar bordes repetidamente.
- Error máximo de anclaje: 0,10983 m; límite de la prueba 0,3 m durante choques/impactos.
- 20 cuerpos dinámicos y 16 articulaciones constantes; ninguna posición, rotación ni velocidad no finita.
- Reinicio limpia caídas, respawn y estados. Una prueba independiente fuerza caída y respawn de cada uno de los cuatro participantes y exige separación del spawn y recuentos físicos constantes.

Las regresiones de H0/H1 se conservan: salto, giro corto, conservación de impulso, recuperación, configuración validada, acumulador, interpolación y WASM Node. Pruebas adicionales comprueban los contactos reales entre torsos, exclusión de autocolisión, reacción diferida, evasión de falta de suelo y transición visual sin interpolar un respawn desde el vacío.

### Navegador

Cuatro pruebas: controles y cámara de H1 en modo solo; panel físico/impactos/presets; menú 0,1,2,3 bots y reinicio; caída al kill plane con cuenta atrás y retorno al suelo. La prueba de menú exige un solo canvas tras reemplazos, cuatro participantes al elegir tres bots, tres filas de debug de IA, ausencia de excepciones JavaScript y ninguna conexión WebSocket desde la build.

Se revisaron capturas a 1440 × 900: `test-results/h2-menu.png` y `test-results/h2-training.png`. No se declara un perfil de rendimiento con cuatro personajes en el hardware de referencia. F2 conserva métricas reales del navegador; medir FPS y sensación en el PC del usuario sigue pendiente.

## Playtest humano pendiente

1. `npm run dev`, abrir http://127.0.0.1:5173 y elegir 3 bots.
2. Jugar tres minutos con WASD, Espacio y cámara; comprobar persecución, lectura de colores y choques.
3. Acercarse al borde, caer y verificar retorno automático después de 3 s. Reiniciar con R y cambiar cantidad con Escape.
4. Revisar si los bots se amontonan, se atascan, evitan demasiado el borde o tardan demasiado en recuperarse. Compartir la sensación y, si hay tirones, los valores de F2.

Sin habilidades, puntuación, temporizador de partida, multiplayer ni arena vertical. La IA básica se centra en la plataforma plana; no está entrenada ni tiene ventajas físicas. H2 requiere esta revisión humana antes de aceptarse o avanzar a H3.
