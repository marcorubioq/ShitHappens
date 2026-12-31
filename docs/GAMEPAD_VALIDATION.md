# Mando — primera integración

## Uso

Conecta un mando por USB o Bluetooth, abre el juego y pulsa un botón para que el navegador lo exponga. Suelta sticks/gatillos un instante después de conectar, volver de otra ventana o salir del menú. Se acepta el mapeo `standard` de Gamepad API; mandos Xbox/PlayStation que el navegador normalice a ese mapeo usan las mismas posiciones. Un mando controla al jugador de esta pestaña, también como invitado P2P.

| Control                                          | Acción                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------- |
| Stick izquierdo                                  | Movimiento analógico relativo a cámara                                 |
| Stick derecho                                    | Cámara libre                                                           |
| A / ✕                                            | Saltar y subir cuando el agarre está listo                             |
| B / ○                                            | Peo/dash, con cooldown y restricciones existentes                      |
| X / □                                            | Agarrar enemigo o recoger mercancía                                    |
| LB/RB o L1/R1                                    | Habilidad anterior/siguiente                                           |
| Cruceta arriba / derecha / abajo                 | Seleccionar meao / vómito / caca                                       |
| RT/R2                                            | Usar seleccionada; mantener meao, cargar vómito y soltar para expulsar |
| LT/L2 + stick derecho vertical                   | Zoom suave entre 5 y 8 m                                               |
| R3                                               | Recentrar cámara                                                       |
| Cruceta izquierda                                | Mostrar/ocultar HUD auxiliar                                           |
| View/Back/Share (posición estándar 8), mantenido | Marcador                                                               |
| Start/Options                                    | Abrir menú; conserva el flujo de lobby existente                       |

En menús: cruceta recorre controles visibles, A/✕ confirma y B/○ vuelve al paso anterior. Los botones +/− ajustan cantidades. El código de sala se escribe con teclado; no se añade teclado virtual en esta fase. Se puede alternar con teclado/mouse y las etiquetas de habilidades cambian con el dispositivo activo. HUD auxiliar sigue oculta al inicio.

Zona muerta radial: 0,18, reescalada para conservar intensidad analógica y limitar diagonales a magnitud 1. Cámara: 2,4 rad/s horizontal y 1,8 rad/s vertical, limitada por dt. Después de una interrupción se exige neutral antes de rearmar; desconectar corta movimiento y gatillo sin borrar fuerzas externas del personaje. Dispositivos sin mapeo estándar muestran aviso en menú y dejan teclado/mouse disponible.

## Arquitectura

`gamepad-reader.ts` normaliza estado y flancos sin DOM. `gamepad-controls.ts` consulta una vez por frame, procesa contexto y transmite movimiento/acciones al `createPlayerInput` existente. `gamepad-menu.ts` navega foco nativo, sin duplicar estado de los menús. Cámara utiliza el mismo follow rig. El mando produce `PlayerInput` ordinario: sin nuevos mensajes, reglas físicas ni habilidades duplicadas. No agrega dependencias.

## Validación y límites

- Unit tests de zona muerta, intensidad, diagonales, conexión, flancos y rearme incluidos en Vitest.
- Playwright usa un mando virtual estándar sobre navigator.getGamepads; comprueba navegación, movimiento, cámara, salto, zoom, chorro, carga/soltado, desconexión con RT, rearme y retorno a teclado.
- Otro caso comprueba salto/dash desde invitado P2P mediante el protocolo existente.
- No se afirma prueba con hardware físico ni Bluetooth real. Sensibilidad y distribución requieren revisión humana con su mando.
- Esta tarea inicia únicamente mando. Adaptación táctil/responsive móvil queda pendiente; no hay ZIP ni push nuevos.

API consultada: [MDN — Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) y [getGamepads](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/getGamepads). El acceso puede depender de contexto seguro, interacción y Permissions Policy; localhost sirve para esta prueba. No se promete acceso por HTTP de LAN desde móvil.

## Checks ejecutados

- npm run typecheck: aprobado.
- npm test -- --reporter=dot: 193 tests en 38 archivos aprobados; incluye los dos casos nuevos del lector de mando.
- npm run lint: aprobado (ESLint y Prettier).
- npm run build: aprobado; conserva aviso previo de bundle grande.
- Playwright final: gamepad.spec.ts + ui-v3.spec.ts + hud-start.spec.ts, 7/7 aprobados. Incluye invitado P2P y zoom del mando.
- Regresión de cámara/ratón: free-camera.spec.ts, 4/4 aprobados durante la integración; sin afirmar playtest físico.

Los casos automatizados son cortos y no repiten la partida observada de tres minutos. No se cambió lockfile ni se empaquetó/publicó.
