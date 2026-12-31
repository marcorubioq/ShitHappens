# UI V3 - alcance autorizado y ejecucion

## Base y decisiones confirmadas

Retomada sobre fc4d61d, descargado de origin/feat/ui-v3-ten-player-lobby antes de implementar. Conserva entrega normal automatica en cualquiera de los dos baños, 5 puntos por entrega, puntuacion y bots de esa version. No modificar fisicas, combate, mapas ni reglas de mercancia.

Referencia original: UI_References/Shit-Happens-UI-Codex-v3/{index.html,style.css,app.js,README.md}. La carpeta y el HTML autonomo del usuario permanecen intactos. Su codigo de demostracion no se ejecuta en el juego.

- Hasta 10 humanos, incluido anfitrion; hasta 13 participantes totales para conservar 12 bots locales. Cada humano reemplaza bot manteniendo capacidad.
- Entrada solo en lobby. Invitado desconectado vuelve a bot en el mismo slot. Host desconectado termina sala, sin migracion.
- El Botin funciona en P2P. Configuracion y simulacion autoritativas del anfitrion; mismas reglas e inputs.
- Menus V3; mantener HUD, marcador Tab y podio vigentes. Auxiliares ocultos al comenzar/reiniciar/revancha, H los muestra.
- No desplegar, generar ZIP nuevo, continuar mercancias/doradas, networking extra ni alterar mecanicas en esta tarea.

## Implementacion prevista y realizada

1. Mantener portada JUGAR/OPCIONES/CREDITOS, cinco pasos modo-jugadores-mapa-rondas-revision, atras/progreso y edicion desde revision. Tipografia Impact/Arial Narrow, titulares en italica y paleta #202020/#f2efe5/#dfff36/#303030/#aaa9a1/#ff6542.
2. React integrado con LabController: menu-state para configuracion real, guest readonly recibe settings reales, inicio llama LocalGameSession, ningun payload o sala demo. Maximos reales 9 rondas / 30-600 segundos.
3. Roster estable por ID, capacidad minima protege el mayor slot conectado tras salidas. Enlaces y canales P2P ya incorporados en checkpoint P2P10; guardas de configuracion se alinean con slots. Validacion de UI y servidor.
4. Arte SVG original de referencia; previsualizaciones renderizadas desde los mismos createArenaView/createFactoryArenaView del juego, sin HUD ni cuenta atras. No son mapas conceptuales inventados.
5. Audio ausente aparece deshabilitado; reducir animaciones es preferencia real persistida. Conservar Fart VFX Lab, F2/F6, pausa/reset, H/Tab, rondas/resultados/revancha y retorno del invitado a partida.
6. CSS limitado a .v3-menu, sin sustituir estilos del HUD/podio. Capturas desktop y ventana estrecha para composicion y circulacion UI. Mensajes de conexion/errores reales, copy code y permisos de host.
7. Formato LF reproducible mediante .gitattributes; scripts Windows CRLF. El pull hecho en Windows produjo advertencias de finales de linea que se normalizan sin cambios de reglas.

## Archivos

- ui/v3/{MenuV3,PlayersScreen,RoomPanel,controls,catalog,menu.css}, App.tsx y assets public/ui-v3.
- Guardas de capacidad: networking/peer-room.ts y server/signaling-server.ts; no cambia protocolo ni transporte.
- Tests de configuracion, senalizacion, asistentes de menu y regresion Playwright de capacidades, modos, camara, habilidades, rondas/podio y sesiones 2/4/10 clientes.
- README, instrucciones futuras de paquete, ROADMAP, GAMEPLAY, ARCHITECTURE, DECISIONS, CHANGELOG y UI_V3_VALIDATION.md.

## Criterios de aceptacion

- Diseno/navegacion fiel a referencia y sin desbordamiento horizontal; todo control accesible por scroll/teclado.
- Sin salas, jugadores, valores de volumen ni resultados simulados. Textos de entrega y puntuacion reflejan la version descargada.
- Invitados no editan configuracion ni inician partidas. Slot/identidad/capacidad se mantienen al entrar/salir.
- HUD/podio, fisica y combate conservados. Sin nuevos assets externos ni dependencias.
- Lint, typecheck, tests, build y navegador pertinentes; resultados reales en UI_V3_VALIDATION.md. No equivalen a playtest humano ni validacion de Internet/TURN.
- Entrega revisable y detenerse. No marcar aceptado sin revision del usuario.
