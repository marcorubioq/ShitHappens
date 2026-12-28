import { useEffect, useRef, useState } from 'react';
import {
  FART_DEFAULTS,
  FART_RANGES,
  exportFartPreset,
  importFartPreset,
} from '@sh/shared';
import type { FartLabConfig, FartNumberKey } from '@sh/shared';

export interface FartLabController {
  configure(config: FartLabConfig): void;
  play(all: boolean): void;
  reset(): void;
  pause(): void;
  auto(value: boolean): void;
  camera(mode: 'orbit' | 'gameplay'): void;
  radius(value: boolean): void;
  stats(): {
    fps: number;
    frameMs: number;
    stepMs: number;
    particles: number;
    seconds: number;
    bodies: number;
    cooldown: number;
    paused: boolean;
    x: number;
    y: number;
    z: number;
  };
}
const LABELS: Record<FartNumberKey, string> = {
  propulsion: 'Impulso de propulsión · N·s',
  knockbackRadius: 'Radio de knockback · m',
  knockback: 'Impulso de knockback · N·s',
  duration: 'Duración de expulsión · s',
  density: 'Densidad de gas · partículas/s',
  startSize: 'Tamaño inicial · m',
  endSize: 'Tamaño final · m',
  expansion: 'Velocidad de expansión · m/s',
  turbulence: 'Turbulencia',
  opacity: 'Opacidad',
  cloudLife: 'Duración de nube · s',
  shockwave: 'Intensidad de onda',
  squash: 'Squash & stretch',
  stiffness: 'Rigidez de recuperación',
  damping: 'Amortiguación',
  cameraShake: 'Vibración de cámara',
};
const groups: { title: string; keys: FartNumberKey[] }[] = [
  {
    title: '01 / PROPULSIÓN',
    keys: ['propulsion', 'knockbackRadius', 'knockback', 'duration'],
  },
  {
    title: '02 / GAS Y EXPANSIÓN',
    keys: [
      'density',
      'startSize',
      'endSize',
      'expansion',
      'turbulence',
      'opacity',
      'cloudLife',
      'shockwave',
    ],
  },
  {
    title: '03 / CUERPO Y CÁMARA',
    keys: ['squash', 'stiffness', 'damping', 'cameraShake'],
  },
];
export function FartLabPanel({
  controller,
}: {
  controller: FartLabController;
}) {
  const [config, setConfig] = useState<FartLabConfig>({ ...FART_DEFAULTS });
  const [stats, setStats] = useState(controller.stats());
  const [auto, setAuto] = useState(false);
  const [camera, setCamera] = useState('orbit');
  const [json, setJson] = useState('');
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = window.setInterval(
      () => setStats({ ...controller.stats() }),
      100,
    );
    return () => window.clearInterval(timer);
  }, [controller]);
  function apply(next: FartLabConfig) {
    controller.configure(next);
    setConfig(next);
  }
  function load(text: string) {
    try {
      apply(importFartPreset(text));
      setJson(text);
      setMessage('Preset importado.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Preset inválido');
    }
  }
  function download() {
    const text = exportFartPreset(config);
    setJson(text);
    const url = URL.createObjectURL(
      new Blob([text], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'shit-happens-fart-preset.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Preset exportado.');
  }
  return (
    <div className="fart-lab">
      <header>
        <a className="wordmark" href="/">
          SHIT HAPPENS<span>EXPERIMENTOS CORPORALES.</span>
        </a>
        <a className="fart-back" href="/">
          ← Entrenamiento
        </a>
      </header>
      <section className="fart-title">
        <div className="eyebrow">H3 / LABORATORIO INDEPENDIENTE</div>
        <h1>
          Fart VFX Lab<span>.</span>
        </h1>
        <p>Presión. Propulsión. Cero dignidad.</p>
      </section>
      <div className="fart-telemetry" aria-label="Métricas del laboratorio">
        <span>
          <b>{stats.fps.toFixed(0)}</b> FPS
        </span>
        <span>
          <b>{stats.frameMs.toFixed(1)}</b> ms/frame
        </span>
        <span>
          <b>{stats.stepMs.toFixed(2)}</b> ms/física
        </span>
        <span>
          <b data-testid="fart-particles">{stats.particles}</b> partículas /
          2048
        </span>
        <span>
          <b>{stats.seconds.toFixed(1)}</b> s simulados
        </span>
        <span>
          <b>{stats.bodies}</b> cuerpos
        </span>
      </div>
      <aside className="fart-panel" aria-label="Configuración del peo">
        <div className="fart-panel-head">
          <span className="eyebrow">MOTOR GASTROINTESTINAL</span>
          <span className="dot" />
        </div>
        <div className="fart-buttons">
          <button onClick={() => controller.play(false)}>
            Reproducir · Shift
          </button>
          <button className="secondary" onClick={() => controller.play(true)}>
            Los cuatro
          </button>
        </div>
        <div className="fart-buttons">
          <button className="secondary" onClick={() => controller.pause()}>
            {stats.paused ? 'Reanudar' : 'Pausar'}
          </button>
          <button className="secondary" onClick={() => controller.reset()}>
            Reiniciar escenario
          </button>
        </div>
        <label className="fart-check">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              controller.auto(e.target.checked);
            }}
          />
          Repetir automáticamente · 3,5 s
        </label>
        <div className="fart-status" data-testid="fart-status">
          {stats.paused
            ? 'En pausa'
            : stats.cooldown > 0
              ? `Recargando ${stats.cooldown.toFixed(1)} s`
              : 'Listo para expulsar'}
          <small data-testid="fart-position">
            X {stats.x.toFixed(2)} · Y {stats.y.toFixed(2)} · Z{' '}
            {stats.z.toFixed(2)}
          </small>
        </div>
        {groups.map((group) => (
          <details key={group.title} open>
            <summary>{group.title}</summary>
            {group.keys.map((key) => (
              <label className="fart-range" key={key}>
                <span>
                  {LABELS[key]}
                  <output>
                    {config[key].toFixed(FART_RANGES[key][2] < 1 ? 2 : 0)}
                  </output>
                </span>
                <input
                  aria-label={LABELS[key]}
                  type="range"
                  min={FART_RANGES[key][0]}
                  max={FART_RANGES[key][1]}
                  step={FART_RANGES[key][2]}
                  value={config[key]}
                  onChange={(e) =>
                    apply({ ...config, [key]: e.target.valueAsNumber })
                  }
                />
              </label>
            ))}
          </details>
        ))}
        <div className="fart-colors">
          {(['startColor', 'endColor'] as const).map((key, i) => (
            <label key={key}>
              {i ? 'Color final' : 'Color inicial'}
              <input
                type="color"
                aria-label={i ? 'Color final' : 'Color inicial'}
                value={config[key]}
                onChange={(e) => apply({ ...config, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {(
          [
            ['aerialDash', 'Dash aéreo · uno por salto'],
            ['speedLines', 'Líneas de velocidad'],
            ['distortion', 'Distorsión del aire · pase adicional'],
          ] as const
        ).map(([key, label]) => (
          <label className="fart-check" key={key}>
            <input
              type="checkbox"
              checked={config[key]}
              onChange={(e) => apply({ ...config, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
        <label className="fart-check">
          <input
            type="checkbox"
            defaultChecked
            onChange={(e) => controller.radius(e.target.checked)}
          />
          Visualizar radio de knockback
        </label>
        <label className="fart-select">
          Cámara
          <select
            aria-label="Cámara"
            value={camera}
            onChange={(e) => {
              setCamera(e.target.value);
              controller.camera(e.target.value as 'orbit' | 'gameplay');
            }}
          >
            <option value="orbit">Orbital · botón derecho / rueda</option>
            <option value="gameplay">Gameplay · botón derecho / rueda</option>
          </select>
        </label>
        <details>
          <summary>04 / PRESETS JSON</summary>
          <div className="fart-buttons">
            <button
              className="secondary"
              onClick={() => apply({ ...FART_DEFAULTS })}
            >
              Restaurar valores
            </button>
            <button className="secondary" onClick={download}>
              Exportar JSON
            </button>
          </div>
          <div className="fart-buttons">
            <button
              className="secondary"
              onClick={() => input.current?.click()}
            >
              Importar archivo
            </button>
            <button className="secondary" onClick={() => load(json)}>
              Aplicar JSON
            </button>
          </div>
          <input
            ref={input}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && file.size <= 12000) void file.text().then(load);
              else if (file) setMessage('Preset demasiado grande');
              e.target.value = '';
            }}
          />
          <textarea
            aria-label="Preset JSON"
            value={json}
            onChange={(e) => setJson(e.target.value)}
            placeholder="Pega un preset JSON versión 1"
          />
          <p role="status" aria-label="Estado del preset">
            {message}
          </p>
        </details>
      </aside>
      <div className="fart-controls">
        <kbd>WASD</kbd> Mover <kbd>ESPACIO</kbd> Saltar <kbd>SHIFT</kbd>{' '}
        Expulsar <kbd>DER ↔</kbd> Cámara{' '}
        <span>Gas procedural · físicas locales · sin red</span>
      </div>
    </div>
  );
}
