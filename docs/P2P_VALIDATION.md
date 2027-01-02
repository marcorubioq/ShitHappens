# Primera sala P2P: ejecución y validación

## Qué está implementado

Etapa H5 autorizada por el usuario: dos humanos conectados mediante WebRTC, con el creador de la sala como autoridad de física y combate. Crear sala devuelve un código de seis caracteres y el invitado se une con ese código. Anfitrión configura 0–2 bots, mapa, rondas y duración. Se conservan doce bots en modo local. Rondas, marcador Tab, pausa del anfitrión, final, podio y revancha se comparten; el invitado controla su propio ID/cámara/HUD y no puede ordenar resultados ni cambiar física.

No es un servidor de juego Colyseus: el usuario aprobó explícitamente P2P como alternativa. `apps/server` solo presenta los navegadores e intercambia SDP/ICE por WebSocket. La partida viaja por dos RTCDataChannels: control fiable/ordenado y state sin orden/retransmisión. Física del anfitrión 60 Hz, snapshots 20 Hz, controles del invitado 30 Hz. Interpolación visual ~50 ms, sin predicción/rollback por ahora. Partículas se reconstruyen localmente desde estados/eventos.

## Probar en este PC

Con dependencias instaladas, en dos terminales desde la raíz:

```powershell
npm run signal
npm run dev
```

1. Abrir http://127.0.0.1:5173/ en dos pestañas o ventanas.
2. En la primera: Crear sala y copiar el código.
3. En la segunda: introducir Código de sala y pulsar Unirse.
4. Esperar a que ambas indiquen que están conectadas. El anfitrión elige parámetros y pulsa Empezar partida.
5. Cada ventana mueve su personaje. H muestra información auxiliar; Tab muestra clasificación.

La señalización escucha `127.0.0.1:8787` y Vite proxifica `/signal`. `GET /health` permite verificarla. Playwright arranca señalización y preview automáticamente si no estaban disponibles.

## Redes distintas e infraestructura pendiente

No se ha publicado el juego o el servicio y no se ha probado con dos conexiones de Internet reales. Los códigos creados aquí solo pertenecen al servicio que se está ejecutando aquí; el enlace loopback no es accesible desde el PC de un amigo.

Para una prueba entre redes se necesita frontend accesible por HTTPS, señalización por WSS (mismo origen `/signal` o endpoint VITE_SIGNAL_URL) y relay TURN autorizado como fallback para redes que no admiten conexión directa. Configuración en `.env.example`; copiar valores propios a `.env` raíz, ignorado por Git. Vite lee ese directorio y solo expone variables con prefijo VITE_. El servidor lee P2P_*.

- P2P_HOST / P2P_PORT: interfaz/puerto de señalización; loopback por defecto para servir detrás de un proxy.
- P2P_ALLOWED_ORIGINS: lista exacta de orígenes frontend permitidos.
- P2P_ICE_SERVERS_JSON: array RTCIceServer para STUN/TURN. Por defecto solo STUN Google (`stun:stun.l.google.com:19302`), sin TURN contratado/configurado.
- VITE_SIGNAL_URL: endpoint WebSocket opcional, fijado al compilar o iniciar Vite.

Usar credenciales TURN temporales por sesión al preparar hosting real. No poner secretos de firma o claves maestras en VITE_*; los clientes deben recibir únicamente credenciales de relay apropiadas para su sesión. Esta entrega soporta configuración del relay, pero no provisiona un TURN, no genera credenciales dinámicas ni garantiza conectividad universal sin él. No hay desplegado público, gastos o cambios de firewall.

## Validaciones realizadas

- `npm run typecheck` y `npm run build`: correctos. Bundle ~5,30 MB / 1,94 MB gzip con advertencia existente.
- `npm run lint`: correcto.
- `npm test -- --reporter=dot`: **124 tests / 30 archivos correctos**. Dos humanos controlables con cero/dos bots, igualdad de reglas, codec/validación de límites, controles mantenidos/discretos, deduplicación, corte a 250 ms, Origin permitido/rechazado, creación/capacidad/cierre de sala y reenvío de señalización. Prueba adicional dirigida del codec cubre snapshot inicial antes de que combate cree sus estados.
- Navegador inicial P2P: se detectó un heartbeat rechazado por un límite numérico diseñado para posiciones, corregido para timestamps enteros seguros. Scripts diagnósticos también tenían selectores de código antes de estar poblado y un nombre exacto que omitía la flecha del botón; corregidos en el test formal.
- Primera prueba formal P2P: movimiento/salto/dash correctos; intento de vómito después de dash podía ejecutarse cuando el personaje ya estaba cayendo fuera de la plataforma. Se ordenan acciones para probar vómito antes del dash sin modificar reglas de combate. Flujo completo posterior correcto en `test-results/p2p-flow`.
- Regresión general `test-results/h5-peer-regression`: **17 casos locales/laboratorios correctos y 2 P2P fallidos**. La validación estricta añadida rechazaba el snapshot inicial porque los estados de combate son lazy y pueden no existir en tick cero/respawn/reset. Corregido sin debilitar validación de estados existentes; regresión unitaria explícita del primer snapshot.
- Repetición dirigida final `test-results/h5-peer-final`: **2/2 correctos**. Dos contextos Chromium reales establecen RTCDataChannels sin mocks del transporte. Caso 1: crear/unirse, parámetros replicados, movimiento/salto/vómito/dash del invitado, pausa, final de ronda, revancha y desconexión de host. Caso 2: dos humanos más dos bots, 75 ms adicionales en cada envío por extremo (~150 ms de ida y vuelta añadidos) y descarte de uno de cada nueve envíos de state; snapshots siguen avanzando, Tab funciona, retorno a lobby y salida del invitado correctos. Es perturbación artificial de mensajes, no un RTT real medido ni un ensayo exhaustivo de NAT.
- Las advertencias ECONNRESET del proxy Vite aparecen al cerrar intencionadamente navegadores/sockets; las pruebas P2P finales no registran errores de página. No se atribuyen a desconexiones inesperadas en mitad de la prueba.

No se afirma un pase de 19/19 en una sola ejecución: se conserva el fallo y su corrección. Las primeras regresiones locales se iniciaron con el build previo mientras se completaba el build de la validación ampliada; las pruebas P2P finales usan el build corregido. El cambio de validación afectaba al transporte P2P.

## Autoridad y límites

El invitado solo envía controles normalizados, no posiciones, fuerzas ni puntajes. Se valida protocolo/versiones, tamaño, número de participantes, arrays y valores de snapshots; número de sala/Origin/payload/frecuencia/capacidad de señalización están limitados. Datos de control a frecuencia excesiva se descartan; inputs de una epoch previa a revancha o reset se ignoran. Acciones discretas viajan fiables y se consumen una vez; movimiento mantenido se libera tras 250 ms sin datos frescos. Snapshot inicial/resultados/pausa y reinicios usan canal fiable. Presets debug del invitado se rechazan.

El anfitrión puede manipular su propia autoridad y tiene ventaja de latencia. El invitado no predice aún su controlador: el input necesita llegar al host y volver como estado. Al salir cualquiera, fallar RTC o perder heartbeat, se cierra la sala y se retorna al lobby. No hay migración de host, reconexión persistente, cuentas, matchmaking público ni cuatro humanos en esta primera etapa. Host debe mantener pestaña activa; una suspensión prolongada puede cerrar conexión. Desconectar señalización después de establecer RTC no corta inmediatamente el DataChannel, pero el cierre de miembro/sala sí se comunica al otro cliente mientras el servicio esté disponible.

## Evidencia

Capturas ignoradas bajo test-results: `p2p-host-lobby.png`, `p2p-guest-play.png`, `p2p-delayed-lobby.png`. Protocolos reproducibles en `tests/e2e/peer.spec.ts`; regresiones unitarias en `peer-game.test.ts`, `remote-input.test.ts` y `signaling-server.test.ts`.

H5 parcial y pendiente de revisión humana. Siguiente validación: dos PCs/redes reales con señalización accesible y TURN, medir latencia/volumen y sensación del invitado; después evaluar predicción y cuatro humanos. Sin nuevo ZIP, push, merge o despliegue.

Comprobación final tras ordenar cancelación/limpieza de conexiones y lectura de entorno: lint, typecheck/build y suite completa de 124 tests correctos. Caso P2P con retraso/pérdida y salida de invitado repetido sobre el build final: 1/1 correcto en test-results/h5-peer-lifecycle-final. Frontend y health de señalización responden HTTP 200; ambos servicios quedan activos localmente para prueba del usuario.

## Estados binarios y sala llena (2027-01-02, protocolo 16)

Los estados recortados van en binario (`packages/shared/src/peer-wire.ts`): torso y extremidades como enteros, el resto como JSON comprimido. Los estados completos y los mensajes de control siguen en JSON. El servidor de salas solo presenta a los jugadores: si se cae, los ya conectados siguen.

Para llenar una sala con clientes reales y medirla:

```
npm run signal
npm run preview
npx tsx scripts/diagnostics/peer-room.mts --humans 10 --bots 3 --seconds 30
```

Con `--channel msedge --headed` usa el navegador y la GPU del PC. Todos los clientes comparten ese equipo: no mide internet, y los FPS de los invitados no representan un PC propio.

## Ruta por el servidor de salas (2027-01-02)

Sin ruta directa a los 7 s, o si ICE falla antes, el invitado pide `relay`; el anfitrión cierra su conexión directa, cambia de ruta y responde. Los mismos mensajes van entonces por el WebSocket de la sala con una cabecera de dos bytes (`packages/shared/src/peer-relay.ts`). El servidor solo los pasa entre el anfitrión y ese invitado, sin interpretarlos, fija quién los envía, descarta estados viejos si el receptor va atrasado y limita tamaño y volumen. La autoridad sigue en el anfitrión.

Límites: esta ruta depende del servidor, así que se corta si el servidor cae; suma su latencia, y al ir por TCP una red con pérdidas se nota más que en la ruta directa. No reemplaza a TURN para quien tenga bloqueados los WebSockets.

Probado con UDP bloqueado en el sistema (dos navegadores en la misma máquina): el invitado entra a los 7,3 s. Falta probarlo en un wifi real que aísle los aparatos.
