# AGENTS.md — Shit Happens

## Reglas permanentes

- UI: iniciar siempre con HUD auxiliar oculto, tambien al reiniciar, cambiar ronda y jugar revancha; H permite mostrarlo. Mantener skills y feedback esencial. No repetir partidas largas sin nueva solicitud.

- Lee START_HERE.md y docs/ROADMAP.md al iniciar. Consulta GDD, ARCHITECTURE y GAMEPLAY antes de tocar sus sistemas.
- Implementa únicamente el hito o tarea autorizada. No avances al siguiente sin aprobación humana.
- Prioridad: sensación física, partidas locales con bots, después multiplayer, finalmente arte. No agregues buffs, vehículos, cuentas, cosméticos, progresión ni mapas extra al MVP.
- TypeScript estricto, npm workspaces, Three.js directo, Rapier 3D WASM, React solo UI, Vite, Node.js LTS, Colyseus para online. Vitest y Playwright. WebGL2 inicial. Consulta documentación oficial de versiones y APIs; conserva lockfile. No inventes APIs.
- Simulación compartida sin DOM, Three.js ni React. Humanos y bots emiten PlayerInput y comparten las mismas reglas. El servidor tiene autoridad online. No dupliques reglas ni sincronices partículas.
- Fixed timestep inicial 1/60 s; separar ticks y render. No asumir determinismo de Rapier entre plataformas.
- Controlador dinámico: preservar respuesta a fuerzas externas. No teletransportar transformaciones para locomoción ni borrar knockback con asignaciones de velocidad. Respawn explícito sí puede reposicionar.
- Ragdoll híbrido incremental; soft body real fuera del MVP. Malla visual independiente del collider.
- Exponer configuración de física y combate, con unidades y valores por defecto. Validar rangos. Los presets debug no alteran una sala online sin autoridad.
- No almacenar secretos, node_modules, dist ni assets sin licencia. Usar .env.example sin secretos reales.
- Evitar archivos monolíticos, dependencias innecesarias y refactors fuera de alcance. No suprimir pruebas para aprobar CI.

## Proceso por tarea

1. Inspeccionar git status, archivos y estado del hito; preservar cambios del usuario.
2. Proponer plan breve con criterios de aceptación y archivos previstos.
3. Implementar cambio mínimo, modular y comprobable.
4. Ejecutar lint, typecheck, tests, build y pruebas de navegador pertinentes. Reportar comandos y resultados reales; no confundir tests unitarios con playtest humano.
5. Actualizar ROADMAP, DECISIONS si aplica, GAMEPLAY si cambia un parámetro, y CHANGELOG.
6. Entregar resumen de cambios, limitaciones, riesgos y siguientes pasos. Detenerse.

## Git

- main estable. Ramas feat/hN-descripcion o fix/...; commits convencionales y pequeños.
- No reset --hard, clean destructivo, force push, publicación, merge ni push remoto sin autorización. No sobrescribir cambios locales.
- No marcar un hito aceptado ni etiquetar release hasta revisión del usuario. Si no hay remoto, trabajar localmente e informar.
