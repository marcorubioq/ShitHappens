# Shit Happens

Prototipo de arena física 3D para navegador. **H4 Arena implementada, pendiente de playtest y aceptación humana.** Mapa de 32 × 32 m con cuatro agujeros, centro abierto sin cubos ni rampas, peligros, agarre de bordes y KOs con atribución. Entrenamiento con 12 bots por defecto (0–12 disponibles) que usan las cuatro habilidades. Primera sala P2P de dos humanos disponible para pruebas locales; señalización para pruebas entre redes preparada para Render.

## Inicio local

Referencia: **Node 24.24.0 LTS**, npm 11 o superior. `.nvmrc` fija la versión de referencia; también se comprobó con el runtime instalado Node 26.3.1. No requiere servicios, credenciales ni configuración de entorno.

```powershell
npm ci
npm run dev
```

Abrir http://127.0.0.1:5173, dejar **Arena abierta**, dejar los 12 bots predeterminados y pulsar **Empezar partida**. También puede elegirse la plataforma plana. Escape o Menú vuelve a la selección. Tras caer al vacío se vuelve automáticamente en 2 segundos; caer a un piso inferior no elimina. Cerca de un borde se puede quedar colgado: aguanta tres segundos y pulsa Espacio para subir. Sin cuenta atrás; los ataques pueden soltarte. Requiere WebGL2. La pestaña oculta suspende la simulación y descarta el tiempo acumulado al regresar. Perder foco libera las teclas mantenidas.

| Control                             | Acción                                    |
| ----------------------------------- | ----------------------------------------- |
| WASD / flechas                      | Movimiento relativo a cámara              |
| Espacio                             | Un salto por pulsación, con suelo válido  |
| Mover el mouse tras capturar cursor | Orbitar cámara                            |
| Rueda                               | Acercar / alejar                          |
| I / Probar impacto                  | Impulso físico de prueba y derribo        |
| Q / E / R                           | Seleccionar mear / vomitar / caca         |
| Clic izquierdo                      | Ejecutar selección; mantener para mear    |
| Shift                               | Peo / dash inmediato                      |
| Reiniciar (botón)                   | Reinicia entrenamiento, bots y caídas     |
| F2 / Física                         | Panel de parámetros, colliders y métricas |
| Pausar / Reanudar                   | Pausa local                               |

La cámara acompaña la posición y conserva el ángulo elegido: retroceder o desplazarse lateralmente no la hace girar. Un clic en el escenario captura el cursor sin atacar; mover el mouse gira sin botones. La rueda ajusta distancia entre 5 y 8 m y **C / Centrar cámara** recentra solo cuando lo pides. El meao alcanza 6 m. Q/E/R seleccionan una habilidad sin lanzarla; el botón izquierdo sobre el escenario ejecuta la selección. La carrera conserva velocidad nominal 6,5 m/s y aceleración máxima 24 m/s². Gravedad -16 m/s² y control aéreo reducido para dar peso. Respuesta más pronta y frenado al invertir; salto con 100 ms de margen tras borde y 120 ms de memoria antes de aterrizar, configurables en F2. Fuera de un ataque, el personaje gira hacia el movimiento, incluido retroceder. El terreno que tapa al personaje se vuelve temporalmente transparente.

**R seleccionada + caer sobre una cabeza:** el mojón se activa sin clic, derriba y concede un rebote que puedes dirigir con WASD. También suelta a los colgados. Solo consume cooldown al acertar; cambiar de habilidad lo desarma. En suelo, clic sigue colocando la trampa.

**H / Mostrar UI** libera el cursor y revela los paneles auxiliares, ocultos al iniciar. H vuelve a ocultarlos; habilidades, tiempo y ronda permanecen visibles. Mantener **Tab** abre la clasificación y soltarlo la cierra. Escape abre el menú también en este modo; H no actúa al escribir en formularios.

Las teclas de juego no se capturan al escribir en formularios. Cambiar parámetros requiere **Aplicar y reiniciar**; son cambios locales de debug. El panel permite comparar ragdoll híbrido, pasivo y activo experimental, restaurar valores y exportar/importar presets JSON versión 1 con validación.

## Fart VFX Lab

[Abrir laboratorio independiente](http://127.0.0.1:5173/?lab=fart), también disponible desde el menú. WASD/flechas para moverse, Espacio para saltar y Shift para expulsar. El panel permite reproducir desde uno o cuatro personajes, ajustar física y efectos en vivo, cambiar entre cámara orbital/gameplay, repetir, pausar e importar/exportar presets JSON. Gas procedural, ondas 3D, estela, deformación elástica y distorsión opcional apagada por defecto. Escenario con dummies físicos, diez cajas y plataformas de tres alturas. El entrenamiento y vómito se conservan. [Controles, arquitectura y validación](docs/FART_VFX_LAB.md).

## Comandos

| Comando                                         | Resultado                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `npm ci`                                        | Instalación reproducible desde `package-lock.json`                 |
| `npm run dev`                                   | Cliente Vite en `127.0.0.1:5173`                                   |
| `npm run lint`                                  | ESLint, límites de imports y formato Prettier                      |
| `npm run typecheck`                             | TypeScript strict; simulación sin biblioteca DOM                   |
| `npm test`                                      | 105 tests Vitest, incluyendo Rapier WASM real                      |
| `npm test -- --reporter=verbose --silent=false` | Tests y mediciones de respuesta/articulaciones                     |
| `npm run build`                                 | Tipos y build del cliente en `apps/client/dist`                    |
| `npm run preview`                               | Build local en `127.0.0.1:4173`                                    |
| `npx playwright install chromium`               | Instala el navegador de pruebas, una vez por entorno               |
| `npm run test:e2e`                              | Dieciséis pruebas Chromium contra la build; ejecutar build primero |
| `npm run format`                                | Aplica formato                                                     |

## Estructura

- `apps/client`: render Three.js/WebGL2, cámara orbital, entrada humana; React únicamente para UI.
- `packages/shared`: configuración validada, PlayerInput y snapshots serializables.
- `packages/simulation`: CharacterSimulation, ragdoll incremental y acumulador, sin DOM, Three.js ni React. Se conserva GameSimulation de H0 con sus pruebas.
- `apps/server`: workspace reservado, sin proceso de servidor ni salas.
- `tests/e2e`: movimiento relativo a cámara, salto, pausa, impacto, recuperación, panel, presets, modos y pérdida de foco.
- `.github/workflows/ci.yml`: instalación, lint, tipos, unitarios, build y Chromium en Node LTS.

Los paquetes internos exponen TypeScript fuente para Vite, Vitest y tipos. No son paquetes distribuibles independientes todavía. El servidor tendrá compilación y ejecución propias en H5.

## Verificación y límites

Ver [arena y bordes H4](docs/H4_VALIDATION.md), [combate H3: controles y pruebas](docs/H3_VALIDATION.md), [verificación de H2](docs/H2_VALIDATION.md), [mediciones de H1](docs/H1_VALIDATION.md) y [roadmap](docs/ROADMAP.md). Los tests de Node conservan regresiones de H0. Las capturas se generan en test-results (salidas locales ignoradas por Git).

Los tests automatizados no sustituyen el playtest humano. El panel mide FPS, frame time y coste medio de step en ventanas de ~0,5 s del navegador que lo ejecuta; no garantiza 60 FPS en el hardware objetivo. La CI está configurada, sin ejecución en GitHub porque no se publicó ningún cambio.

El personaje usa una cápsula dinámica y cuatro extremidades pequeñas articuladas. El modo activo es un experimento limitado; no es un active ragdoll humanoide completo. No hay animación de marcha ni cámara con oclusión para entornos complejos. El entrenamiento base tiene una plataforma y bordes abiertos con respawn automático; Fart VFX Lab añade fixtures de prueba de distintas alturas y objetos dinámicos.

`rapier3d-compat` integra WASM en JavaScript para la misma inicialización en Node y navegador. La build advierte de un chunk de aproximadamente 5,24 MB / 1,92 MB gzip; la advertencia permanece visible y la optimización se difiere. El render del Fart VFX Lab se carga aparte (≈42 kB).

`meoncio.fbx` se conserva localmente, sin importar ni incluir en Git. Su licencia y pipeline GLB se revisarán antes de integrarlo. El RAR y la carpeta de extracción original se conservan e ignoran en Git; documentación y prompts están copiados a la raíz.

## Documentación y fuentes oficiales

[Inicio](START_HERE.md), [diseño](docs/GDD.md), [arquitectura](docs/ARCHITECTURE.md), [gameplay](docs/GAMEPLAY.md), [decisiones](docs/DECISIONS.md), [flujo de trabajo](docs/WORKFLOW.md).

- [Rapier: inicialización y compat](https://rapier.rs/docs/user_guides/javascript/getting_started_js/)
- [Rapier: fuerzas e impulsos](https://rapier.rs/docs/user_guides/javascript/rigid_body_forces_and_impulses/)
- [Rapier: articulaciones](https://rapier.rs/docs/user_guides/javascript/joints/)
- [Rapier: consultas de escena](https://rapier.rs/docs/user_guides/javascript/scene_queries/)
- [Rapier: CCD](https://rapier.rs/docs/user_guides/javascript/rigid_body_ccd/)
- [Three.js](https://threejs.org/docs/)
- [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/), [Playwright](https://playwright.dev/docs/test-webserver)
- [Node: versiones LTS](https://nodejs.org/en/about/previous-releases)

Q/E/R seleccionan mear, vomitar y trampa; clic izquierdo ejecuta la selección (mantener para mear). Shift usa peo/dash. Botón derecho arrastrado orbita y C recentra. HUD muestra selección y cooldown; F2 configura parámetros locales.

El dash inicial de 10 m/s superaba la distancia objetivo (≈5,5 m hasta frenar). Una medición con 8 m/s dio 4,042 m desde reposo en suelo libre; se adopta ese valor y una regresión de distancia. Spawn ahora descarta trampas enemigas cercanas. No se inicia arena H4 ni online, y el balance humano permanece pendiente.

## D17 — Aproximación de líquido en tiempo real (2026-12-28)

El usuario autorizó líquido visual balístico con caída y salpicaduras para el orine. Se elige pool CPU limitado con superficie conectada y gotas instanciadas, conservando historia de emisión, para equilibrar continuidad visual y coste en WebGL2. No se implementa SPH/PBF, presión, volumen conservado ni refracción de pantalla. Las partículas no intervienen en fuerzas/colisiones de gameplay; Rapier y las cuatro habilidades conservan sus reglas.

Pausa y menú congelan el delta del efecto para no seguir emitiendo al detener simulación. Gen de vida limpia gotas antiguas, y los slots reutilizados verifican serial antes de conectar geometría. El acabado se afina tras inspección visual y se documenta como prototipo, pendiente de revisión humana.

## D18 — Vómito viscoso sobre el modelo balístico (2026-12-28)

Tras aprobar el orine, el usuario pide un vómito más desagradable. Se reutiliza el modelo visual con perfil independiente: ráfaga concentrada, grumos de colores, hilos y manchas efímeras. Se evitan nuevos cuerpos físicos y un solver volumétrico; las tres instancias compartidas y los pools limitan coste y memoria. No cambia la autoridad del combate ni el acabado del orine. La revisión humana del vómito sigue pendiente.

El usuario pide corregir el abanico plano y conservar restos que reboten. Se sustituye el abanico cosmético por sección circular estrecha y se separa la comida del líquido: su reposo y vida de 4,5 s requieren un pool propio con rebote/fricción. Son consultas de suelo simples sin nuevos cuerpos Rapier; un cuarto mesh instanciado limita el coste. No se cambia el cono autoritativo de combate.

## Entrega H2 — 2026-12-28

Bots locales implementados. README explica cómo iniciar Entrenamiento y docs/H2_VALIDATION.md detalla las pruebas y el playtest de tres minutos pendiente. H3 no iniciado; esperar aceptación de H2 y autorización del siguiente hito.

## Entrega H3 — 2026-12-28

El usuario autoriza combate con «dale con eso». H3 implementado, sin atribuir un playtest de H2 no registrado. Ver docs/H3_VALIDATION.md y README para controles y pruebas. H4 no iniciado; esperar revisión humana y autorización.

Centro abierto solicitado y segunda partida grabada completada; ver docs/H4_PLAYTEST_OPEN_CENTER_3MIN.md y H4_VALIDATION.md para datos, límites y verificaciones vigentes.

## Compartir con amigos en Windows

Ejecutar npm run package:playtest para generar ZIP en dist/playtest-windows. Extraer todo y abrir Jugar.exe; no requiere Node.js ni Internet. Mantener el lanzador abierto. Partida local contra bots, sin online entre PCs. Ver [empaquetado Windows](docs/WINDOWS_PLAYTEST.md).

Animación procedural de pasos, salto/caída/aterrizaje y ataques disponible en desarrollo. Dash dirigido por movimiento; protección breve frente a trampas encadenadas. Checkpoint anterior: 57fc775, etiqueta checkpoint/h4-before-animation. El ZIP para amigos sigue en la versión anterior hasta nueva solicitud de empaquetado.

## Partida local por rondas

El lobby configura bots, cantidad de rondas y segundos por ronda. Valores iniciales: doce bots, tres rondas de 120 segundos. KOs acumulados, desempate por menos caidas e igualdad completa compartida. Entre rondas, Siguiente ronda; al final, podio animado, clasificacion y Revancha con la misma configuracion. H muestra auxiliares, ocultos por defecto; Tab mantiene el marcador abierto. Ver docs/LOCAL_MATCH_VALIDATION.md para pruebas y limites. El ZIP anterior no se actualiza en esta tarea.

## Señalización para jugar entre redes

El servicio de Render también sirve el juego: abre `https://<servicio>.onrender.com/` y crea o únete a una sala, sin instalar nada ni escribir la dirección del servidor. Los pasos de abajo sirven para montar el servicio o para jugar con el ZIP.

1. En [Render](https://dashboard.render.com/), abre **New → Blueprint**, autoriza el acceso al repositorio y elige la rama `feat/ui-v3-ten-player-lobby`. Aplica el `render.yaml` incluido, que crea el Web Service gratuito de señalización. Render proporciona `PORT` y TLS. El juego sigue corriendo en el PC del anfitrión.
2. Abre `https://<servicio>.onrender.com/health` y espera el JSON de Shit Happens. El plan gratuito se suspende después de 15 minutos sin tráfico entrante y puede tardar cerca de un minuto en arrancar.
3. Todos extraen el mismo ZIP de Windows y abren `Jugar.cmd`. En **Jugadores y bots → Servidor de salas**, todos ingresan `wss://<servicio>.onrender.com/signal`. El anfitrión crea la sala y comparte el código para que entren los invitados.
4. Pulsa **F2** en la sala o durante la partida para ver señalización, estado ICE y recopilación de candidatos, ruta WebRTC, RTT y errores. Una ruta `host` usa un candidato local, `srflx` o `prflx` indican una dirección descubierta por ICE y `relay` indica TURN.

El servidor entrega Google STUN (`stun:stun.l.google.com:19302`) por defecto. ICE sigue intentando rutas LAN directas, así que en la misma red pueden usar `Servidor.cmd` y su dirección `ws://` como siempre. Si ICE falla entre redes, algunas variantes de NAT, CGNAT o firewall requieren TURN. Para incorporarlo, configura `P2P_ICE_SERVERS_JSON` en el servicio con la lista de servidores ICE y credenciales TURN de corta duración. La variable reemplaza la lista predeterminada, así que incluye Google STUN si quieres mantenerlo.

## Primera sala P2P

Para probar dos jugadores aquí, mantener `npm run signal` y `npm run dev` en dos terminales y abrir dos pestañas de http://127.0.0.1:5173/. En una, Crear sala; en otra, introducir el código y Unirse. El anfitrión inicia y configura la partida. Sala inicial de dos humanos con hasta dos bots; local conserva doce. Para probar entre redes, despliega la señalización en Render con los pasos de abajo. Algunas redes también requieren TURN. Ver [P2P_VALIDATION.md](docs/P2P_VALIDATION.md).

Cámara vigente: mouse libre y apuntado de mira central durante captura. Escape libera cursor/abre menú; H y F2 permiten acceder a auxiliares. Al volver, clic en escenario recaptura sin disparar. Las habilidades mantienen sus controles previos en esta primera revisión; el vómito cargado, la retirada de caca aérea y el balance nuevo del dash aún no se implementan. Ver docs/FREE_CAMERA_VALIDATION.md.

### Probar el greybox de El Botin

En el lobby local elige **El Botin - greybox**. La **Arena abierta** original sigue disponible. Nuevo mapa inicia con tres bots y rondas de 90 s, editables. F6 alterna gameplay, isometrica ortografica, superior y libre orbital (izquierdo orbita, derecho desplaza, rueda zoom). Volver a gameplay con F6 y clic para capturar mouse. F2 permite inspeccionar colliders con el panel existente. L2 dispone de una normal recogible con F; todavia no hay robos ni entregas funcionales. Documentacion en [docs/loot](docs/loot/IMPLEMENTATION_PLAN.md).

El Botin L2 agrega una caca normal de prueba: acercate y pulsa **F** para recoger; la llevas sobre la cabeza sin perder velocidad o habilidades. Al quedar derribado, colgado o KO la sueltas y puede recuperarse. Las repisas accesibles conservan el objeto; si cae al vacio vuelve tras un aviso de recuperacion. **Todavia no hay entregas, robos ni doradas**. F2 > Mercancia normal L2 (solo servidor de desarrollo) permite ajustar valores en local.

Ajuste vigente de El Botin: apoyo fisico reforzado en rampas sin eliminar resbalones por trampa; bots buscan la normal y persiguen al portador, recalculando camino cuando no avanzan. HUD auxiliar siempre oculto al iniciar/reiniciar/revancha; **H** lo muestra. Ver [validacion de rampas e IA](docs/loot/RAMP_AI_FIX_VALIDATION.md).

## Menu UI V3 vigente

Abrir el juego y pulsar JUGAR. Recorrer Modo -> Jugadores -> Mapa -> Rondas -> Revision y pulsar A JUGAR. Los accesos del progreso y Editar permiten volver a ajustes. Combate libre usa Arena abierta; El Botin usa La Fabrica; Entrenamiento usa la plataforma. El Botin permite recoger con F y entregar automaticamente en los circulos de ambos baños por 5 puntos.

En Jugadores, cada humano conectado sustituye un bot manteniendo el total configurado, hasta 13 participantes y 10 humanos. Crear sala devuelve codigo real; otro PC introduce el mismo servidor de salas (si se usa uno portatil), codigo y Unirse. Entrada solo en lobby y ajustes solo del anfitrion. Al desconectarse invitado, vuelve bot; si sale host termina sala. Ver docs/P2P_VALIDATION.md y docs/UI_V3_VALIDATION.md para conectividad entre redes y limites de pruebas.

OPCIONES permite reducir animaciones, guardado localmente, y acceder al Fart VFX Lab. Audio todavia no implementado: sus controles aparecen inactivos. HUD y podio conservan estilo anterior; H muestra auxiliares, Tab marcador, F2 diagnostico, F6 vistas de El Botin.
