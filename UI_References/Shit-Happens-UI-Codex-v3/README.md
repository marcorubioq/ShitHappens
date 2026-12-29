# Shit Happens UI v3

Abrir index.html o el HTML autónomo. Invitaciones integradas en Jugadores y bots. La capacidad se define como bots configurados + anfitrión; bots efectivos = max(0, capacidad - humanos conectados). Los invitados reemplazan bots; al salir, los bots regresan. La demo permite simular invitados sin red.

Integración: window.ShitHappensRoom debe exponer create(), join(code), leave() y devolver snapshots {code,host,players:[{name,ready}]}. Emitir shit-happens:room-update con snapshot actualizado. El adaptador real debe validar capacidad, identidad y autoridad del anfitrión, sincronizar configuración y gestionar desconexiones. El prototipo no implementa transporte P2P ni conexión real. El evento shit-happens:start entrega la configuración con bots efectivos y totalPlayers. No se emite para salas demo.
