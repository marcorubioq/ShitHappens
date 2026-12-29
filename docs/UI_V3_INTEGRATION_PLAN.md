# Plan de integracion UI V3 - visual pausada para entrega P2P10

## Encargo y estado

Integrar referencia UI V3 fielmente, con datos reales de juego, jugadores/bots/mapas/modos/rondas y P2P. Preservar funcionalidades; no modificar fisicas ni combate. Usuario confirma hasta10 humanos. Decisiones confirmadas: hasta 10 humanos; entrada solo en lobby; desconexion restaura bot; El Botin L2 P2P obligatorio; menus V3 y HUD/podio actuales.

Repositorio base:370d15e, rama actual fix/loot-ramp-stability-and-bot-routing. UI_References es contenido nuevo del usuario, sin modificar ni sobrescribir. No se ha encontrado ZIP: esta ya descomprimido. El HTML autonomo y la carpeta Shit-Happens-UI-Codex-v3 tienen CSS y JS identicos.

## Referencia comprobada

- Archivos: UI_References/Shit-Happens-UI-Codex-v3/{index.html,style.css,app.js,README.md}; equivalente autonomo Shit-Happens-UI-v3.html.
- Paleta: fondo #202020, tinta #f2efe5, acido #dfff36, panel #303030, tenue #aaa9a1 y coral #ff6542.
- Titulares/botones: Impact, Arial Narrow, Liberation Sans Narrow, sans-serif; fuerte, italica, mayusculas. Cuerpo Arial. No hay archivos de fuente incluidos ni assets externos descargables.
- Composicion: portada; pasos modo -> jugadores/bots/invitacion -> mapa -> rondas -> revision; opciones y creditos, atras y edicion desde resumen. Responsive y reducir animaciones.
- Crear/unirse/copiar codigo dentro de jugadores/bots. SVG originales de referencia son arte de interfaz; no representan entidades del juego. Las vistas conceptuales del mapa se sustituyen por capturas reales correspondientes.
- El prototipo no ejecuta gameplay ni implementa P2P: room demo, invitados de ejemplo, payload JSON y salidas simuladas se eliminan de produccion. Su contrato window.ShitHappensRoom es una propuesta de adaptador, no la arquitectura obligatoria del juego React.

## Auditoria funcional

| Sistema real     | Implementacion actual                                                         | Implicacion                                                                                         |
| ---------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| UI React         | App.tsx, TrainingMenu.tsx, PeerLobby.tsx, LabController                       | Descomponer pantallas V3 y conectar controller; no montar una segunda app con estado paralelo       |
| Datos de partida | shared/training.ts, match.ts, LocalGameSession                                | Rondas1-9/30-600s, max13 participantes locales; preservar limites reales frente a prototipo10/300   |
| Modos/mapas      | vertical original, flat entrenamiento, loot fabrica L2                        | Combate -> Arena abierta; Entrenamiento -> Plataforma; Botin -> Fabrica, sin inventar entregas/robo |
| P2P              | PeerRoom con una rtc, PeerGame con un buffer de invitado, servidor host/guest | Ampliacion real a anfitrion +9 invitados; no basta modificar el selector                            |
| Identidades      | guest player-1 y humanos1 o2; codec max4 IDs                                  | Sustituir supuestos por slots/IDs estables, roster y canales por peer                               |
| Autoridad        | anfitrion simula60Hz, invitados mandan inputs; datos20Hz                      | Conservar reglas compartidas y autoridad, particulas visuales locales                               |
| Lobby            | bots configurados separadamente y max2 online                                 | Nueva capacidad total estable; bots efectivos=capacidad-humanos; humanos max10                      |
| Audio            | no hay motor de audio implementado                                            | No fingir efecto de sliders; recomendacion deshabilitar volumen/musica hasta sistema real           |
| HUD              | H oculta auxiliares, skills/feedback esenciales siguen; Tab, podio y revancha | Conservar conducta; alcance visual del HUD pendiente de respuesta                                   |
| Diagnosticos     | F2, F6, VFX Lab, pause/reset, configuraciones                                 | Conservar accesos secundarios, no forzar datos debug en flujo principal                             |

## Capacidad y reemplazo

Confirmado: hasta10 humanos, incluido anfitrion. Propuesta de capacidad total1-13 para preservar12bots+humano actuales. El anfitrion define capacidad en lobby, nunca por debajo de humanos presentes. Un humano ocupa un slot de bot; la capacidad total no cambia por entrar/salir.

Ejemplos: capacidad4 =1humano+3bots inicialmente, luego2humanos+2bots; capacidad13 con10humanos =3bots. Capacidad4 no permite10humanos hasta que anfitrion la aumente. Rechazar sala llena y el humano11 sin desalojar jugadores. UI muestra capacidad, humanos reales y bots efectivos; sin convidados demo.

Al desconectarse un invitado, recuperar bot en su mismo slot. Entrada durante ronda esta pendiente de decision; si se autoriza, intercambiar controlador humano/bot conservando cuerpo/velocidad/cooldowns/KO/carga/puntuacion, sin reconstruir mundo ni modificar reglas fisicas. Migracion de anfitrion no se agrega: su salida termina sala con mensaje y retorno seguro, conducta actual.

## Arquitectura propuesta de P2P

Estrella autoritativa: anfitrion mantiene hasta9 conexiones WebRTC, una por invitado; los invitados no forman una malla entre ellos. Signaling gestiona identidad, roster, capacidad, altas/bajas y direccionamiento SDP/ICE al destinatario correcto. PeerRoom mantiene Map<peerId,connection/channels>, y PeerGame buffers de input por peer/slot. Cada invitado recibe su ID real y perspectiva, sin hardcode player-1.

Una misma configuracion validada rige UI, señalizacion y simulacion. El anfitrion controla mapa/modo/rondas/capacidad; invitado consulta y emite sus inputs, no fabrica resultados o identidad. Definir version de protocolo actualizada y errores de version claros. Validar tamaños de snapshots y backpressure antes de prometer rendimiento para10; medir con todos los slots y efectos activos. No asumir determinismo Rapier ni replicar particulas.

No implementar migracion de host, cuentas, matchmaking, despliegue, crossplay ni nuevas mecanicas. Pruebas funcionales locales de multiples clientes no demuestran conectividad de Internet real; HTTPS/WSS/TURN y prueba entre redes siguen siendo verificacion separada.

## Fases propuestas

1. **Contratos y reglas de sala.** Modelar modo/mapa compatible, capacidad, roster/slots y permisos. Tests puros del reemplazo1-10humanos, reserva de cupos, desconexion, sala llena y configuracion invalida. Resolver decisiones pendientes primero.
2. **UI V3 fiel en React.** Crear componentes/pantallas en ui/v3, CSS acotado con tokens del prototipo, arte SVG provisto y vistas reales de mapas. Mantener navegacion de cinco pasos, atras y editar desde revision; fuentes y composicion verificadas con capturas. Sin alteraciones de fisica/combate.
3. **Conexion local real.** Selectores reflejan capacidades actuales; empezar inicia LocalGameSession con valores reales. Conservar configuraciones existentes, labs, pausa, H/F2/F6, Tab, rondas/resultados/podio y revancha. El Botin muestra el estado real L2 y no promete entregas/robo/doradas inexistentes.
4. **P2P hasta10humanos.** Extender senalizacion, conexiones, IDs y buffers; roster sincronizado con capacidad estable y reemplazo/restauracion de bots. Invitacion/codigo/copiar/iniciar usan datos reales, sin modo demo. Alta a mitad de ronda y Botin online segun respuestas.
5. **Estados finales y compatibilidad.** Carga, reconexion o fallo, sala llena, host desconectado, invitado sin permisos; opciones reales y creditos sin inventar nombres. Ajuste visual de HUD/resultados solo segun alcance elegido.
6. **Verificacion y entrega.** Lint, typecheck, tests, build; Playwright para navegacion y fidelidad visual desktop/ventana estrecha, datos locales, H oculto por defecto y sesiones2/4/10clientes. Comprobar desconexiones, capacidad invariable y que no desaparezcan habilidades/rondas/modos. Sin partida larga grabada ni ZIP sin solicitud. Commits pequenos, detenerse para revision.

## Archivos previstos

- Nuevos: apps/client/src/ui/v3/*; contratos/tests de roster en packages/shared/src; documentacion de validacion V3.
- Adaptar: App.tsx, TrainingMenu/PeerLobby o sus reemplazos conectados, controller.ts, main.tsx y CSS del cliente.
- P2P: networking/peer-room.ts, peer-game.ts, remote-input.ts; server/signaling-server.ts; shared/peer.ts y training.ts; gestion de participantes en LocalGameSession.
- Tests: nuevos de capacidad/identidad/reemplazo y navegacion; adaptar selectores e2e a V3 conservando la cobertura real, no suprimir pruebas para aprobar.
- Mantener intactos: CharacterSimulation, Ragdoll, CombatSystem y configuracion de fuerzas/ataques; geometria de mapas. Cualquier necesidad inesperada fuera de este alcance se presenta antes de tocarla.

## Criterios de aceptacion

- Pantallas y navegacion reproducen referencia, tipografia/paleta/composicion coherentes y responsive sin controles recortados.
- Sin salas, jugadores, disponibilidad, mapas o resultados simulados. Preferencias locales validas pueden persistir, no son datos de partida inventados.
- Capacidad total permanece constante al entrar/salir; invitado sustituye un bot, y una baja restaura bot; no dobles propietarios de slot ni input de otro jugador.
- Hasta10humanos con anfitrion autoritativo; no mostrar conexion como lista antes de datos/canales correctos. Invitados no cambian ajustes del host.
- Mapas/modos actuales siguen accesibles con limites honestos; ninguna mecanica de combate/fisica se altera.
- HUD auxiliar oculto al iniciar, reiniciar y revancha. Se conserva toda funcionalidad existente o acceso secundario equivalente.
- Se reporta por separado verificacion funcional y rendimiento10clientes. Error preexistente ECONNRESET del test de señalizacion se diagnostica dentro de la fase de red, sin ocultar fallos.

## Decisiones pendientes enviadas al usuario

1. Entrada de nuevos humanos solo en lobby o tambien durante ronda, manteniendo personaje/estado.
2. Habilitar El Botin L2 en P2P ahora o conservarlo local por el momento.
3. Integrar V3 solo en menus o extender estilo a HUD/Tab/resultados/podio que no tienen referencia V3 propia.

Supuestos recomendados: conservar max13slots totales y limite10humanos; restaurar bot al desconectar; configuracion solo host; audio no implementado se muestra inactivo, sin fingir sliders funcionales; no crear musica ni completar entregas/robos. Creditos solo con datos confirmados.

Usuario prioriza ZIP con interfaz anterior y P2P10 antes de continuar V3. Servidor portatil autorizado expresamente. Ver P2P10_PACKAGE_VALIDATION.md. No se ha integrado el diseno V3.
