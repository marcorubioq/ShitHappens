# Playtest portable para Windows

Extraer todo el ZIP y abrir Jugar.exe. El lanzador sirve el juego compilado en un puerto libre de 127.0.0.1 y abre el navegador predeterminado. Mantener su ventana abierta mientras se juega; cerrarla detiene el servidor. No abrir index.html directamente.

Requiere Windows 10/11 y navegador con WebGL2. No necesita Node.js, Python, instalador, privilegios de administrador ni Internet. Partida local con 12 bots por defecto (0–12 disponibles), sin online entre PCs.

## Compilar y comprobar

```powershell
npm run package:playtest
powershell.exe -NoProfile -File scripts/playtest/verify.ps1 -ArchivePath "RUTA_AL_ZIP"
```

El empaquetado ejecuta tipos/build y compila el lanzador .NET Framework AnyCPU de scripts/playtest. Ese compilador solo se necesita en la máquina que prepara el paquete. El ZIP fechado se guarda bajo dist/playtest-windows, ignorado por Git. Incluye LEEME.txt, VERSION.txt y licencias locales de Three.js, React, React DOM, scheduler y Rapier. No incluye fuentes del proyecto, node_modules, secretos, grabaciones ni assets FBX/RAR sin licencia.

El host C# usa TcpListener en loopback, puerto libre, GET/HEAD, MIME de módulos y validación de rutas/Host. No instala servicios ni reserva URL de Windows. La ventana WinForms abre el navegador predeterminado. El verificador extrae el ZIP en ruta con espacios, arranca el mismo ejecutable en modo oculto y comprueba el juego en Chromium bloqueando solicitudes externas. Apaga el servidor al finalizar.

## Evidencia y límites

ZIP comprobado: ShitHappens-Windows-H4-20261229-103758-421.zip, aproximadamente 1,94 MB. Build/tipos, lint y verificación del ZIP extraído correctos: HTTP, assets, HEAD, errores, límites de carpeta/Host, arena, gas y laboratorio sin errores de página ni solicitudes externas. El comprobador se corrigió para usar el nombre exacto del laboratorio; los fallos iniciales no se presentan como aprobados. El servidor lee cabeceras antes de rechazar métodos no admitidos.

El ejecutable no tiene firma de editor y Windows puede mostrar un aviso de reputación. No se cambia la configuración de seguridad. Falta playtest humano en los PCs de los amigos. El chequeo usa el modo headless del mismo ejecutable y no sustituye probar doble clic y navegador predeterminado en cada equipo. No se repite una partida de tres minutos para empaquetar.

Fuentes: [TcpListener](https://learn.microsoft.com/en-us/dotnet/api/system.net.sockets.tcplistener?view=netframework-4.8) y [ProcessStartInfo.UseShellExecute](https://learn.microsoft.com/en-us/dotnet/api/system.diagnostics.processstartinfo.useshellexecute?view=netframework-4.8).

## Entrega actualizada: doce bots y trampas

ZIP: ShitHappens-Windows-H4-20261229-114459-596.zip (1.939.824 bytes). SHA256: DDB9B06C9B2C3992653B9DCCDCFD1DFEAC8C5595028EF3D1EE6C25917E339CF9. Incluye doce bots seleccionados por defecto, cuatro placas direccionales, hélice reforzada, animaciones nuevas y mayor empuje de orine. El ZIP anterior se conserva.

Build/tipos y 115 tests correctos. Empaquetado con scripts/playtest/build.ps1 -SkipBuild después del build validado. Verificación del ZIP extraído en ruta con espacios correcta: HTML/assets, HEAD/404/POST, rutas/Host, selección de doce bots, trece participantes, arena, peo y laboratorio sin errores de página ni solicitudes externas. La primera comprobación sufrió ECONNRESET al leer un recurso local; una segunda ejecución completa del mismo archivo pasó. No se presenta el fallo como aprobado ni se oculta mediante cambio del paquete.

Evidencia de arranque real del ZIP: dist/verificacion con espacios/20261229-114606-038/paquete-12bots.png. Balance y rendimiento en GPU/PCs de amigos siguen pendientes de prueba humana. No se repite partida larga para preparar esta entrega.
