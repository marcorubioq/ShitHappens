import { HEAD_POOP_MIN_FALL_SPEED } from '@sh/shared';
import type { Ability, CombatSnapshot } from '@sh/shared';
import type { LabController } from './controller';

const abilities: readonly [Ability, string, string][] = [
  ['pee', 'Mear', 'Q'],
  ['vomit', 'Vomitar', 'E'],
  ['trap', 'Cagar', 'R'],
  ['dash', 'Peo', 'SHIFT'],
];
export function CombatHud({
  controller,
  combat,
  respawning,
  touch = false,
}: {
  controller: LabController;
  combat: CombatSnapshot;
  respawning: boolean;
  touch?: boolean;
}) {
  const { participants } = controller.training();
  const human = participants[0]!.id;
  const state = combat.actors[human];
  const stunned = (state?.stunRemaining ?? 0) > 0;
  const held = !!state?.grabbedBy;
  const selected = controller.selectedSkill();
  const pad = controller.gamepad().active;
  const fire = touch ? 'el botón' : pad ? 'RT/R2' : 'clic izquierdo';
  const body = controller.snapshot();
  const airborne = !body.grounded;
  const blocked =
    respawning ||
    stunned ||
    held ||
    !!state?.grabMiss ||
    ['downed', 'recovering', 'fallen', 'hanging'].includes(body.state);
  const descending = body.body.velocity.y < -HEAD_POOP_MIN_FALL_SPEED;
  return (
    <div className="combat-hud" aria-label="Habilidades">
      <div className="combat-status" role="status">
        {respawning || body.state === 'fallen'
          ? 'Reapareciendo · volverás al escenario'
          : body.grip
            ? body.grip.ready
              ? `Colgado · ${touch ? 'toca Subir' : `${pad ? 'A/✕' : 'Espacio'} para subir`}`
              : 'Colgado · aguanta para poder subir'
            : body.state === 'downed'
              ? 'Derribado · recuperando el equilibrio'
              : body.state === 'recovering'
                ? 'Levantándose · recuperando el control'
                : held
                  ? `¡Te agarraron! · ${touch ? 'toca ✊' : `aprieta ${pad ? 'X/□' : 'F'}`} muy rápido · ${Math.round((state?.grabEscape ?? 0) * 100)} %`
                  : state?.grab
                    ? `Apunta con la vista · patada en ${state.grab.remaining.toFixed(1)} s`
                    : state?.grabMiss
                      ? 'Fallaste el agarre · quedaste expuesto'
                      : stunned
                        ? state!.trappedRemaining
                          ? `Atrapado en la caca · ${state!.trappedRemaining.toFixed(1)} s`
                          : `Aturdido · ${state!.stunRemaining.toFixed(1)} s`
                        : state?.vomitCharging
                          ? `Cargando vomito - suelta ${fire} para disparar`
                          : state?.windup
                            ? `${state.windup.ability === 'vomit' ? 'Preparando vómito' : 'Preparando trampa'} · ${state.windup.remaining.toFixed(1)} s`
                            : state?.channeling
                              ? `Chorro · ${state.channelRemaining.toFixed(1)} s`
                              : selected === 'trap' && airborne
                                ? state?.airPoopUsed
                                  ? body.rebounding
                                    ? `Rebote · ${touch ? 'palanca' : pad ? 'stick izquierdo' : 'WASD'} para redirigir`
                                    : 'Mojón aéreo usado · aterriza para rearmar'
                                  : descending
                                    ? 'Mojón armado · cae alineado sobre una cabeza'
                                    : 'Mojón armado · alinea el cuerpo sobre una cabeza'
                                : state && state.immunityRemaining > 0
                                  ? `Protección breve · ${state.immunityRemaining.toFixed(1)} s`
                                  : touch
                                    ? ''
                                    : selected
                                      ? `${abilities.find(([id]) => id === selected)![1]} seleccionado · ${fire}${selected === 'pee' ? ' mantenido' : ''}`
                                      : pad
                                        ? 'LB/RB: habilidad · RT/R2: usar · B/○: peo'
                                        : 'Selecciona Q / E / R y usa clic izquierdo'}
      </div>
      {!touch && selected === 'vomit' && !blocked && (
        <div
          className="vomit-charge"
          aria-label="Carga de vómito"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((state?.vomitCharge ?? 0) * 100)}
        >
          <span>
            {state?.vomitCharging
              ? `CARGANDO ${Math.round((state.vomitCharge ?? 0) * 100)}% - SUELTA PARA VOMITAR`
              : `MANTÉN ${fire.toUpperCase()} PARA CARGAR`}
          </span>
          <div>
            <i
              style={{
                width: `${state?.windup?.ability === 'vomit' ? (state.vomitCharge ?? 0) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      )}
      {!touch && (
        <div className="ability-slots">
          {abilities.map(([id, name, key]) => {
            const cooldown = state?.cooldowns[id] ?? 0;
            const active = id === 'pee' && state?.channeling;
            return (
              <button
                key={id}
                data-testid={`ability-${id}`}
                data-cooldown={cooldown.toFixed(2)}
                aria-label={name}
                aria-pressed={id === 'dash' ? undefined : selected === id}
                data-selected={selected === id}
                disabled={
                  id === 'dash' && (blocked || cooldown > 0 || !!state?.windup)
                }
                className={`ability${active ? ' active' : ''}${selected === id ? ' selected' : ''}`}
                onClick={
                  id === 'dash'
                    ? () => controller.useAbility('dash')
                    : () => controller.selectSkill(id)
                }
              >
                <small>
                  {pad ? (id === 'dash' ? 'B/○' : 'LB/RB · RT/R2') : key}
                </small>
                <b>{name}</b>
                <span>
                  {blocked
                    ? 'NO DISPONIBLE'
                    : cooldown > 0
                      ? `${cooldown.toFixed(1)} s`
                      : active
                        ? 'ACTIVO'
                        : id === 'dash' && state?.airDashUsed
                          ? '1 AÉREO USADO'
                          : selected === id
                            ? 'SELECCIONADO'
                            : 'LISTO'}
                </span>
              </button>
            );
          })}
          <div
            className={`ability${state?.grab || held ? ' active' : ''}`}
            data-testid="ability-grab"
            data-cooldown={(state?.grabCooldown ?? 0).toFixed(2)}
          >
            <small>{pad ? 'X/□' : 'F'}</small>
            <b>Agarrar</b>
            <span>
              {held
                ? '¡SUÉLTATE!'
                : blocked
                  ? 'NO DISPONIBLE'
                  : state?.grab
                    ? `${state.grab.remaining.toFixed(1)} s`
                    : (state?.grabCooldown ?? 0) > 0
                      ? `${state!.grabCooldown!.toFixed(1)} s`
                      : 'LISTO'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
