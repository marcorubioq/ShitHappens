# Gestión de Git y sesiones Codex

## Preparación local (Windows PowerShell)

Crear repo privado vacío desde GitHub. Clonar con `git clone https://github.com/TU_USUARIO/shit-happens.git` y entrar con `cd shit-happens`. Copiar documentación de este paquete a la raíz. Alternativa: inicializar local con `git init -b main` si no hay remoto y posteriormente conectar el repo autorizado. No sobrescribir un repo con código existente.

## Ramas e issues

- main estable. Una rama por tarea/hito: feat/h0-foundation, feat/h1-physics-lab, feat/h2-bots, etc.
- Issues opcionales por objetivo verificable (p. ej. H1.2: conservar impulso externo al mover).
- Commits pequeños: `feat(physics): add dynamic character controller`, `test(bots): cover safe respawn`, `docs: record H2 limitations`.
- Antes de merge: revisar diff, CI, playtest cuando corresponda y aceptar el hito. Push, PR, merge y release solo con autorización.
- No guardar credenciales ni binarios generados. Documentar pipeline de assets; evaluar Git LFS cuando aparezcan binarios grandes.

## Scripts objetivo en la raíz

`npm ci`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. En H5 añadir `npm run dev:server` y documentar cómo levantar cliente/servidor. Codex debe confirmar nombres reales, versiones, puertos y comandos en README.

## CI

Instalación reproducible con lockfile, Node compatible, lint, typecheck, tests y build; Playwright smoke cuando sea viable. No necesitar secretos ni red de juego en CI. Reportar fallos sin esconderlos.

## Informe al cerrar cada sesión

- Hito/tarea, estado y rama.
- Archivos modificados y decisiones.
- Comandos ejecutados, resultados y cobertura.
- Qué se probó en navegador y qué queda para playtest humano.
- Riesgos, regresiones y pendientes.
- Criterios de aceptación cumplidos/no cumplidos.
- Siguiente tarea sugerida, sin ejecutarla automáticamente.

## Rutina del usuario

Abrir Codex en la raíz, usar el prompt H correspondiente. Revisar implementación, correr la build local y jugar contra bots. Guardar presets y feedback en docs. No avanzar si el núcleo físico sigue siendo incómodo.
