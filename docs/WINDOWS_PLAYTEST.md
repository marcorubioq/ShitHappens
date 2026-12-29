# Playtest portable para Windows

Extraer todo el ZIP y abrir Jugar.exe. El lanzador sirve el juego compilado en un puerto libre de 127.0.0.1 y abre el navegador predeterminado. Mantener su ventana abierta mientras se juega; cerrarla detiene el servidor. No abrir index.html directamente.

Requiere Windows 10/11 y navegador con WebGL2. No necesita Node.js, Python, instalador, privilegios de administrador ni Internet. Partida local contra 0–3 bots, sin online entre PCs.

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
