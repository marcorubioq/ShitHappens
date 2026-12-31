# UI V3 - integracion y validacion

Base: fc4d61d; misma rama feat/ui-v3-ten-player-lobby. Usuario autoriza retomar despues de descargar sus commits nocturnos. Entregas en baños y puntuacion pertenecen a esa base y se conservan. Pendiente revision visual/humana; no aceptacion de hito ni publicacion.

## Resultado

Menu principal V3 predeterminado: portada, modos, jugadores/bots/invitacion, mapa, rondas, revision, opciones y creditos. Volver/progreso/editar mantienen configuracion real. Empezar invoca el controlador del juego, no un launcher de demostracion. Invitados reciben ajustes del anfitrion y no pueden modificarlos ni iniciar. RoomPanel usa servidor/codigo/roster reales y copiar portapapeles, con errores y estados reales.

13 participantes maximos y 10 humanos maximos; capacidad estable al entrar/salir. Slots no se renumeran: minimo de capacidad incluye el ID mas alto que siga conectado. Protecciones de UI, PeerRoom y senalizacion impiden esconder ese jugador al reducir bots. Bot toma el mismo personaje si se desconecta invitado durante ronda. Sin migracion de host ni nuevos ingresos en ronda.

Fuente/display, colores, composicion y SVG provienen de referencia original del usuario. CSS restringido a .v3-menu. El render 3D se suspende mientras el menu opaco esta abierto; simulacion ya pausada por el menu, sin alterar timestep o gameplay. Capturas/render de mapas provienen de geometry/view actuales, sin HUD o contador incrustados ni mapas conceptuales. No se usaron dependencias o assets externos nuevos.

Audio deshabilitado honestamente porque no hay motor. Reducir animaciones se guarda en localStorage y se aplica realmente. Se conservan laboratorio, configuracion de bots, F2/F6, H/Tab, camara, habilidades, pausa/reset, rondas, podio y revancha. Guest puede volver a su partida desde la portada si abre menu. Perdida de host muestra error visible.

No cambian CharacterSimulation, CombatSystem, control de fuerzas, fisica del mapa ni reglas de mercancía. Los archivos descargados que aparecian modificados por CRLF se normalizaron a LF sin cambios semanticos; .gitattributes hace reproducible el checkout de ambos PCs.

## Comprobaciones

- Unitarios: 186 tests / 36 archivos correctos, incluidos configuracion real, capacidad y slots dispersos.
- Primer navegador: 4/5 correctos; fallo del test nuevo por selector parcial de cantidad de rondas (coincidia tambien con botones +/-). Se usa nombre exacto; no cambia comportamiento ni se elimina cobertura.
- Flujo corregido: 6/6 correctos en test-results/ui-v3-flow-check. Ciclo dos rondas/podio/revancha; P2P de dos clientes con acciones y desconexion de host; P2P con retraso/pérdida artificial; wizard/revision/edicion y opciones; ventana estrecha.
- Inicio/reset con HUD oculto y greybox/mapas/F6: 2/2 correctos en test-results/ui-v3-first-pass, antes del ajuste del selector.
- Regresion ampliada: 19/23 correctos inicialmente, incluidos diez clientes WebRTC y pruebas de camara/skills/VFX/12 bots. Cuatro tests antiguos fallaban por esperar header en portada o botones auxiliares tras reset sin mostrar H. Se adaptan a portada V3 y HUD oculto requerido, sin cambiar mecanicas ni quitar aserciones.
- Final-check: 6/8 correctos; cubre caso de cuatro clientes, slots dispersos, permisos de invitado, vuelta a partida, revision/edicion, opciones/reducir animacion y ventana estrecha. Dos tests disparaban H antes de que el inicio/reset de HUD se reflejara en React; el helper espera desaparicion del menu y HUD de partida, usando condiciones visibles en lugar de sleeps.
- Correccion de controles: 2/2 correctos en test-results/ui-v3-controls-final, movimiento/camara/saltos/pausa/reset y animaciones/ataques/recuperacion.
- Cobertura total de 32 casos de navegador con pases repartidos entre esas ejecuciones; no se afirma 32/32 en una sola corrida. Se conservan fallos y correcciones en sus logs.
- Lint, typecheck, unitarios y build se ejecutan sobre codigo final (logs ui-v3-release-*). Bundle WASM grande conserva aviso existente. No confundir unitarios/pruebas automatizadas con playtest humano.

## Evidencia y limites

Capturas: test-results/ui-v3-flow-check (home/review/settings/narrow), test-results/ui-v3-regression y validacion final. Revision visual desktop 1440x900 y ventana 680x820, sin desbordamiento horizontal. La ventana estrecha requiere scroll vertical, como referencia responsive. Los previews limpios estan en apps/client/public/ui-v3/map-*.png.

WebRTC se valida en contextos Chromium reales del mismo PC; no prueba NAT/Internet/TURN ni diez equipos fisicos. Chromium automatizado usa SwiftShader; no se afirma FPS en la RTX del usuario. No se repite partida larga grabada.

El ZIP de Drive conserva entrega anterior y no se vuelve a generar en esta tarea. Plantillas de instrucciones de futuro paquete se actualizan para V3; no se ejecuta packaging. No push ni despliegue nuevos.
