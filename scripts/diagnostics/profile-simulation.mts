import { LocalGameSession } from '@sh/simulation';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const results = [];
const quantile = (values: number[], q: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!;
};
for (const arena of ['flat', 'vertical', 'loot'] as const)
  for (const bots of [0, 3, 12]) {
    const session = await LocalGameSession.create({ arena, bots });
    const step: number[] = [],
      snapshot: number[] = [];
    try {
      for (let tick = 0; tick < 720; tick++) {
        const now = performance.now();
        session.step();
        const end = performance.now();
        session.snapshot();
        if (tick > 60) {
          step.push(end - now);
          snapshot.push(performance.now() - end);
        }
      }
      results.push({
        arena,
        bots,
        stepMs: {
          median: quantile(step, 0.5),
          p95: quantile(step, 0.95),
          p99: quantile(step, 0.99),
          max: Math.max(...step),
        },
        snapshotMs: {
          median: quantile(snapshot, 0.5),
          p99: quantile(snapshot, 0.99),
          max: Math.max(...snapshot),
        },
      });
    } finally {
      session.dispose();
    }
  }
const output = process.argv[2] ?? 'test-results/simulation-performance.json';
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
