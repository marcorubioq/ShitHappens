# ZIP Windows P2P10 sin UI V3

Entrega autorizada el 2026-12-29, interfaz anterior conservada. Revision humana pendiente; sin push, despliegue ni aceptacion de hito.

## Cambios

Servidor de senalizacion con roster de hasta 10 humanos, direccionamiento SDP/ICE a cada invitado, limite de capacidad y bloqueo de entrada durante ronda. Host conserva autoridad de simulacion a 60 Hz, snapshots a 20 Hz e inputs a 30 Hz. Una conexion RTC por invitado con canales fiable/no fiable. Protocolo 2; no mezclar con versiones anteriores.

PeerGame maneja buffers por ID. F recoge de forma fiable una sola vez. El Botin L2 replica mercancía/portador/estados/eventos sin añadir entregas, doradas ni reglas nuevas. Al salir un invitado se cambia su controlador a bot conservando cuerpo, fuerzas, cooldowns, mercancia y puntaje. Las secuencias autoritativas continúan al cambiar controlador. No se alteraron CharacterSimulation, ragdoll, CombatSystem ni sus parámetros.

Capacidad online inicial 10; se configura mediante bots libres en menu anterior, hasta 10 participantes online en esta entrega. Entrar reemplaza bot; salir conserva total. Local mantiene 13 participantes como maximo. El host debe mantener su navegador abierto y evitar suspender el PC. Salida de host termina sala, sin migracion.

Paquete incluye Jugar.cmd, Jugar.exe alternativo, Servidor.cmd, frontend compilado, servidor empaquetado sin dependencias externas obligatorias, Node v26.3.1 x64 y licencias. Jugar.cmd usa servidor HTTP solo loopback; servidor de salas escucha TCP 8787 en todas las interfaces al abrir Servidor.cmd. Solo el anfitrion necesita abrirlo. No altera firewall/router. Se admite Origin de loopback con puerto variable exclusivamente en modo portatil; servicio de desarrollo conserva lista explicita.

## Verificacion

- npm run lint: correcto; UI_References excluida por ser material original del usuario sin integrar, no codigo de produccion ni tests.
- npm run typecheck y npm run build: correctos. Advertencia existente de bundle grande (~5,36 MB / 1,95 MB gzip).
- npm test -- --reporter=dot: 177 tests / 34 archivos correctos. Incluye diez humanos en tres arenas, snapshot validado, reemplazo sin reposicionar, limites de sala, rechazo de ingreso tardio, enrutamiento, salida de host y F fiable/deduplicada.
- Chromium real, tests/e2e/peer-ten.spec.ts: 1/1 correcto, diez clientes WebRTC en El Botin, snapshots avanzan, HUD inicial oculto, desconexion produce un bot manteniendo total diez y entrada tardia rechazada. Evidencia en test-results/p2p10-browser, p2p10-lobby.png y p2p10-bot-replacement.png. Es prueba funcional automatizada en un solo PC, no medicion de diez equipos ni playtest humano.
- Primera regresion de dos clientes: movimiento, salto, vomito, dash, pausa, fin y revancha llegaron al final; fallo por texto 'conexion' sin tilde frente al selector. Corregido el texto. Se conserva evidencia fallida. Caso con latencia/pérdida artificial paso.
- Regresion final de dos clientes: **2/2 correctos**, controles, rondas, revancha, desconexion y retraso/perdida. Log: test-results/p2p10-peer-corrected.log.
- ZIP final extraido: servidor HTTP local y senalizacion ejecutados con Node incluido; dos contextos Chromium se conectan y arrancan El Botin, sin errores de pagina. Log: test-results/p2p10-portable-check.log. Se verifica Jugar.cmd mediante su entrada headless; Jugar.exe queda alternativo, no se afirma validacion final de su ventana GUI.
- ZIP: ShitHappens-Windows-P2P10-20261229-193546-692.zip. Los primeros paquetes intermedios no son la entrega.

## Uso y limites

Extraer ZIP. Un PC abre Servidor.cmd. Todos abren Jugar.cmd, escriben ws://IP-DEL-SERVIDOR:8787/signal, uno crea sala, comparte codigo y espera que todos esten listos. Elegir mapa/bots/rondas e iniciar. Ver LEEME.txt del paquete.

En LAN usar IP privada del servidor. Internet: VPN compartida o IP/puerto TCP accesible. Loopback 127.0.0.1 solo sirve en el PC del servidor. No hay hosting publico ni TURN contratado; config.example.json permite servidores ICE propios. No se comparten secretos ni .env. No afirmar conectividad universal o 60 FPS con diez equipos sin prueba real.

UI V3 queda pendiente. Esta tarea termina con el ZIP revisable; no se vuelve a empaquetar ni se continua V3 automaticamente.
