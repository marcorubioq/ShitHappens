# Swarm test UI V3

Version auditada: 92f7fec, sobre fc4d61d. Solicitud expresa de swarm test. Tres agentes en solo lectura revisaron UI/navegacion, salas/P2P y regresiones/ciclo de vida; el agente principal reprodujo los hallazgos con Chromium y un servidor aislado. No se cambia codigo del producto en esta tarea.

## Resultado

- Suite de navegador corta: **7/7 correctos** en test-results/swarm-v3-browser. Incluye diez clientes WebRTC reales en un PC, cuatro clientes con slots dispersos/permisos, inicio/reset/HUD, mapas y UI/opciones/responsive.
- Casos limite adicionales: **7 defectos confirmados**, detallados debajo. Que la suite habitual pase no implica ausencia de fallos.
- Unitarios se verifican nuevamente en test-results/swarm-unit.log. No se ejecuta otra partida larga ni prueba entre redes reales. No ZIP, push ni despliegue.

## Defectos confirmados

| ID  | Prioridad | Defecto                                                                                             | Ubicacion                                                                                    |
| --- | --------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| S1  | P1        | Error SDP/ICE de un invitado termina la sala completa, incluso con otro invitado sano conectado.    | apps/client/src/networking/peer-room.ts:214                                                  |
| S2  | P2        | Peer recien conectado puede caer inmediatamente si negociar tarda mas de 10 segundos.               | peer-room.ts:157,248,310                                                                     |
| S3  | P2        | Sala de mas de 10 minutos se cierra cuando queda solo host, aunque la partida siga activa con bots. | apps/server/src/signaling-server.ts:315                                                      |
| S4  | P2        | Aplicar preset despues de salir invitado resucita su slot como humano sin jugador ni bot.           | apps/client/src/main.tsx:346,360; packages/simulation/src/gameplay/local-game-session.ts:508 |
| S5  | P2        | Pulsar de nuevo El Botin al editar modo sobrescribe bots y tiempo configurados.                     | apps/client/src/ui/v3/MenuV3.tsx:121                                                         |
| S6  | P2        | Espacio no activa JUGAR aunque el boton tenga foco; input de juego cancela la activacion nativa.    | apps/client/src/input/player-input.ts:53-74                                                  |
| S7  | P3        | Cantidad de bots fuera de rango produce resumen incoherente antes del error de inicio.              | apps/client/src/ui/v3/PlayersScreen.tsx:26; controls.tsx:61                                  |

### S1 - negociacion individual cierra sala

Crear host + invitado y esperar ambos canales/lista de dos humanos. Un tercer cliente se une a esa misma sala de prueba y envia respuesta SDP con contenido invalido. El servidor la retransmite; setRemoteDescription falla y el catch comun llama fail(), que dispone todos los enlaces del host. Resultado observado: host muestra No se pudo negociar la conexion; invitado sano muestra Error en la conexion. No se tocaron salas ajenas ni se investigaron protecciones criptograficas.

Correccion sugerida: aislar errores de un peer con drop(peerId) y conservar conexiones sanas; no llamar fail global por error individual. Evidencia: swarm-adversarial-confirmed.log, swarm-adversarial-results.json y swarm-room-negotiation.png.

### S2 - heartbeat cuenta negociacion como inactividad

Retrasar 11 segundos setRemoteDescription solo en host de una sala propia, sin cambiar sistema/reloj. Canales abrieron aproximadamente a 12553 ms y se cerraron a 13402 ms: menos de un segundo despues de abrir. seen sigue con fecha de creacion de RTC, no de ready, por lo que el siguiente heartbeat lo considera vencido. Resultado reproducido: invitado pierde conexion.

Correccion sugerida: reiniciar seen al abrir ambos canales y separar timeout de negociacion del de enlace listo. Evidencia: swarm-slow-negotiation.json y su log.

### S3 - expiracion durante partida activa

Servidor aislado con host/invitado, phase playing=true confirmado por respuesta. Salir invitado; simular Date.now +601 segundos solo dentro del proceso de prueba y ejecutar un heartbeat. Host cierra con codigo 1000 y razon Room expired pese a playing=true. No se cambia hora del PC ni se espera una partida de diez minutos.

Correccion sugerida: expirar salas realmente inactivas/lobby, no partidas activas que siguen con bots. Evidencia: swarm-room-expiry.json y script aislado .mts.

### S4 - preset recupera roster antiguo

Iniciar cuatro participantes (dos humanos y dos bots). Salir invitado: queda un humano y tres bots. Host H/F2 -> Aplicar y reiniciar con valores sin modificar. Se observa ahora dos humanos y dos bots, aunque el roster de red contiene solo host. setHumanControllers cambia brain/humanIds; snapshot publica opciones actuales, pero simulation.options conserva originales y se usa al reconstruir. El camino de preset de combate usa las mismas opciones obsoletas (revisado por codigo; reproduccion por preset fisico).

Correccion sugerida: reconstruir desde roster actual/estado actualizado, no opciones de inicio inmutables. Evidencia: swarm-preset-ghost.png y resultados JSON.

### S5 - editar el mismo modo borra ajustes

El Botin: ocho bots y 150 segundos; llegar a revision, Editar Modo, pulsar la tarjeta El Botin ya seleccionada y Guardar. Se convierten en tres bots y 90 segundos sin aviso. Correccion sugerida: aplicar defaults solo al cambiar efectivamente de modo, conservando ajustes en reeleccion. Evidencia JSON con resumen antes/despues.

### S6 - Espacio bloqueado en menu

En portada, enfocar JUGAR y pulsar Espacio: sigue en portada. createPlayerInput hace preventDefault sobre Space incluso cuando foco esta en un button de menu; el boton no pasa isEditing. Las flechas tambien estan canceladas por ese handler, pero no se incluye su comportamiento en el recuento de reproducciones.

Correccion sugerida: reservar teclas para gameplay solo cuando controla el juego, respetar elementos interactivos y navegacion accesible de radio-cards.

### S7 - resumen numerico contradictorio

Un humano, escribir 14 en Bots disponibles: muestra 1 humano(s) + 14 bots / 13 participantes. El inicio sigue rechazando la capacidad invalida; no se encontro bypass. Correccion sugerida: validar al editar o mostrar valores coherentes y error inmediato, en lugar de recortar solo el total. Evidencia: swarm-invalid-summary.png.

## Pendiente no confirmado

Posible carrera al iniciar: humanos se capturan antes de await replaceSession y la sala se bloquea al emitir start. Un join simultaneo podria quedar fuera del start/snapshot inicial. Solo revision estatica; no se cuenta como defecto reproducido ni se afirma que ocurra.

## Alcance y seguimiento

No cambian fisica, combate, mercancias ni UI durante esta auditoria. Priorizar S1, luego S2/S3/S4, despues los estados UI. Es necesario corregir y agregar regresiones especificas antes de aceptar el multiplayer como cerrado. Los 7/7 casos normales y los 7 defectos de borde son resultados compatibles. Validacion local automatizada, no playtest humano ni prueba de NAT/TURN/Internet o de FPS en hardware del usuario.

Artefactos bajo test-results son locales e ignorados por Git. Informe contiene pasos suficientes para repetirlos. La primera ejecucion del script adversarial fallo por intentar clicar UI con Pointer Lock; se corrigio el arnes para usar H. La confirmacion S1 espera explicitamente conexion del invitado sano antes de introducir el tercer peer, para evitar confundir una entrada fallida con desconexion de alguien ya conectado.

## Correcciones de los siete defectos confirmados

S1–S7 corregidos, pendientes de revisión humana. Los errores SDP/ICE se aíslan por peer; el heartbeat comienza al abrir los canales; las partidas activas no caducan por quedarse con bots. Los presets reconstruyen desde el roster vigente. Reseleccionar el modo conserva ajustes, el teclado funciona en menús y la cantidad de bots se limita al editar.

Validación posterior: 187 tests unitarios y 15 pruebas Chromium aprobados, incluidos diez clientes WebRTC, negociación retrasada once segundos, SDP inválido con un invitado sano y ambos tipos de preset tras desconexión. Ver SWARM_FIX_VALIDATION.md. La posible carrera de inicio sigue sin confirmarse; no se presenta como corregida.
