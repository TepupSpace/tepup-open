import { describe, it, expect } from 'vitest';
import { checkBlock } from '@/lib/schemas/blocks';
import { validateContributorBlocks } from '@/lib/schemas/content-validation';
import { mockChartCombo, mockChartPie, mockExperiment } from '@/lib/blocks/demo-mocks';
import {
  POSES,
  applyProps,
  initialScene,
  mixState,
  sceneAt,
  sceneBeforeStep,
  settleStep,
  stepDuration,
  stickGeometry,
} from '@/lib/blocks/stick-engine';

describe('chart block schema', () => {
  it('accepts the demo charts', () => {
    expect(checkBlock(mockChartCombo).ok).toBe(true);
    expect(checkBlock(mockChartPie).ok).toBe(true);
  });

  it('needs one value per category', () => {
    const bad = { ...mockChartCombo, series: [{ name: 'x', kind: 'bar', data: [1, 2], color: 'blue' }] };
    expect(checkBlock(bad).ok).toBe(false);
  });

  it('refuses scatter mixed with bars and unknown colours', () => {
    const mixed = {
      type: 'chart',
      variant: 'cartesian',
      categories: ['a'],
      series: [
        { name: 'cột', kind: 'bar', data: [1], color: 'blue' },
        { name: 'điểm', kind: 'scatter', data: [{ x: 1, y: 2 }], color: 'rose' },
      ],
    };
    expect(checkBlock(mixed).ok).toBe(false);
    const accentHue = { ...mockChartCombo, series: [{ name: 'x', kind: 'bar', data: [1, 2, 3, 4, 5, 6], color: 'indigo' }] };
    expect(checkBlock(accentHue).ok).toBe(false);
  });

  it('pie needs at least one pie', () => {
    expect(checkBlock({ type: 'chart', variant: 'pie', pies: [] }).ok).toBe(false);
  });
});

describe('experiment block schema', () => {
  it('accepts the demo experiment, also from contributors', () => {
    expect(checkBlock(mockExperiment).ok).toBe(true);
    const r = validateContributorBlocks([mockExperiment]);
    expect(r.ok).toBe(true);
  });

  it('refuses changes to unknown actors, long steps, portrait stages and bad paths', () => {
    const unknown = { ...mockExperiment, steps: [{ caption: 'x', alt: 'x', changes: [{ actor: 'ghost', to: { x: 1 } }] }] };
    expect(checkBlock(unknown).ok).toBe(false);
    const long = { ...mockExperiment, steps: [{ caption: 'x', alt: 'x', changes: [{ actor: 'me', delay: 3000, dur: 2000, to: { x: 1 } }] }] };
    expect(checkBlock(long).ok).toBe(false);
    const portrait = { ...mockExperiment, stage: { width: 400, height: 800 } };
    expect(checkBlock(portrait).ok).toBe(false);
    const path = { ...mockExperiment, actors: [{ id: 'p', kind: 'path', d: 'M0 0 L10 10"/><script>' }] };
    expect(checkBlock(path).ok).toBe(false);
  });

  it('refuses media outside the allowlist for contributors', () => {
    const img = { ...mockExperiment, actors: [{ id: 'i', kind: 'image', src: 'https://evil.example.com/a.png' }], steps: [{ caption: 'x', alt: 'x' }] };
    expect(validateContributorBlocks([img]).ok).toBe(false);
  });
});

describe('stick engine', () => {
  it('draws a stable path for each named pose', () => {
    for (const pose of Object.values(POSES)) {
      const g = stickGeometry(pose, 'happy');
      expect(g.body.startsWith('M0 0L')).toBe(true);
      expect(g.body).not.toMatch(/NaN/);
      expect(g.head.r).toBe(52);
    }
    expect(stickGeometry(POSES.stand).body).toBe(stickGeometry(POSES.stand).body);
  });

  it('accumulates changes step by step', () => {
    const s1 = sceneBeforeStep(mockExperiment.actors, mockExperiment.steps, 2);
    expect(s1.s1.opacity).toBe(1);
    expect(s1.me.mood).toBeUndefined();
    const s3 = sceneBeforeStep(mockExperiment.actors, mockExperiment.steps, 3);
    expect(s3.me.mood).toBe('awkward');
    expect(s3.me.limbs).toEqual(POSES.think);
  });

  it('interpolates within a step and settles at the end', () => {
    const start = sceneBeforeStep(mockExperiment.actors, mockExperiment.steps, 1);
    const changes = mockExperiment.steps[1].changes!;
    const total = stepDuration(changes);
    expect(total).toBe(1700);
    expect(sceneAt(start, changes, 0).s1.opacity).toBe(0);
    const mid = sceneAt(start, changes, 150).s1.opacity!;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(sceneAt(start, changes, 500).s2.opacity).toBe(0); // chưa tới lượt người thứ hai
    const end = sceneAt(start, changes, total);
    expect(end).toEqual(settleStep(start, changes));
  });

  it('mixes numbers and switches discrete props halfway', () => {
    const a = initialScene([{ id: 'x', kind: 'text', x: 0, text: 'một' }]).x;
    const b = applyProps(a, { x: 100, text: 'hai' });
    expect(mixState(a, b, 0.25).x).toBe(25);
    expect(mixState(a, b, 0.25).text).toBe('một');
    expect(mixState(a, b, 0.75).text).toBe('hai');
  });
});
