# Correcciones del swarm UI V3

Alcance: siete defectos confirmados de docs/SWARM_UI_V3_REVIEW.md. Sin cambios de físicas, combate, mercancías, dependencias ni protocolo.

- S1: un SDP/ICE rechazado elimina solo al peer afectado y conserva los jugadores sanos.
- S2: heartbeat reiniciado al abrir ambos canales; negociación de once segundos permanece conectada después.
- S3: partidas activas con bots no caducan por diez minutos desde creación; volver al lobby inicia un intervalo de inactividad nuevo.
- S4: presets físicos y de combate conservan el roster actual tras desconexión, sin humanos fantasma. La reconstrucción local de mercancías utiliza también el snapshot vigente.
- S5: reseleccionar modo conserva bots y duración; cambiar de modo mantiene sus valores predeterminados.
- S6: Space activa botones del menú y flechas/Home/End navegan modos. La entrada de gameplay queda suspendida en el menú.
- S7: bots limitados al editar, respetando capacidad máxima y slots humanos existentes.

## Verificación ejecutada

- npm run typecheck: aprobado.
- npm test -- --reporter=dot: 187 tests / 36 archivos aprobados.
- npm run build: aprobado; persiste advertencia de tamaño del bundle.
- Playwright: swarm-fixes.spec.ts, room-slots.spec.ts, peer-ten.spec.ts, ui-v3.spec.ts, hud-start.spec.ts y free-camera.spec.ts, un worker: 15/15 aprobados.
- La regresión de caducidad adelanta Date.now dentro del proceso de test; no cambia el reloj del equipo.
- Comprobación final adicional del teclado: 1/1 aprobado tras el ajuste de lint. Los artefactos bajo test-results son temporales y Playwright puede limpiarlos al comenzar otra ejecución.

Validación automatizada local, no playtest humano ni prueba entre redes/NAT/TURN. La posible carrera de entrada durante inicio permanece sin confirmar. No se grabó video ni se ejecutó otra partida de tres minutos. No se empaquetó ni publicó. Revisión humana pendiente.
