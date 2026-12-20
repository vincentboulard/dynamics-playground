import { describe, expect, it } from 'vitest';
import {
  billiardSignedDistance,
  createBilliardParticles,
  createGasParticles,
  logisticMap,
  logisticRegime,
  logisticSeries,
  mixingIndex,
  GAS_BOUNDS,
  pendulumBobs,
  pendulumEnergy,
  stepBilliardParticle,
  stepGasParticles,
  stepPendulum,
  type GasParticle,
  type PendulumState,
} from './engine';

describe('billiards', () => {
  it('uses signed distance for both table shapes', () => {
    expect(billiardSignedDistance({ x: 400, y: 250 }, 'circle')).toBeLessThan(0);
    expect(billiardSignedDistance({ x: 400, y: 250 }, 'stadium')).toBeLessThan(0);
    expect(billiardSignedDistance({ x: 0, y: 0 }, 'circle')).toBeGreaterThan(0);
    expect(billiardSignedDistance({ x: 0, y: 0 }, 'stadium')).toBeGreaterThan(0);
  });

  it.each(['circle', 'stadium'] as const)(
    'keeps a reflected particle inside the %s and preserves its speed',
    (shape) => {
      const [particle] = createBilliardParticles(1, shape, 7);
      particle.position = shape === 'circle' ? { x: 590, y: 250 } : { x: 690, y: 250 };
      particle.velocity = { x: 180, y: 35 };
      const initialSpeed = Math.hypot(particle.velocity.x, particle.velocity.y);
      for (let index = 0; index < 500; index += 1) {
        stepBilliardParticle(particle, shape, 1 / 60);
        expect(Number.isFinite(particle.position.x)).toBe(true);
        expect(Number.isFinite(particle.position.y)).toBe(true);
        expect(billiardSignedDistance(particle.position, shape)).toBeLessThan(0.02);
      }
      expect(Math.hypot(particle.velocity.x, particle.velocity.y)).toBeCloseTo(
        initialSpeed,
        8,
      );
    },
  );
});

describe('particle mixing', () => {
  it('creates a deterministic, balanced two-color gas', () => {
    const first = createGasParticles(60, 123);
    const second = createGasParticles(60, 123);
    expect(first).toEqual(second);
    expect(first).toHaveLength(60);
    expect(first.filter((particle) => particle.color === 0)).toHaveLength(30);
    expect(mixingIndex(first)).toBe(0);
  });

  it('keeps the two colors on their own sides while the divider is closed', () => {
    const particles = createGasParticles(40, 9);
    for (let index = 0; index < 120; index += 1) {
      stepGasParticles(particles, 1 / 60, true);
    }
    expect(particles.every((particle) => (particle.color === 0 ? particle.x < 400 : particle.x > 400))).toBe(true);
  });

  it('rewards both local color balance and spatial spread', () => {
    const separated: GasParticle[] = [
      { x: 50, y: 50, vx: 0, vy: 0, color: 0 },
      { x: 750, y: 450, vx: 0, vy: 0, color: 1 },
    ];
    const balanced: GasParticle[] = [
      { x: 50, y: 50, vx: 0, vy: 0, color: 0 },
      { x: 60, y: 50, vx: 0, vy: 0, color: 1 },
    ];
    expect(mixingIndex(separated)).toBe(0);
    expect(mixingIndex(balanced)).toBeGreaterThan(0);
    expect(mixingIndex(balanced)).toBeLessThan(1);

    const cellWidth = (GAS_BOUNDS.right - GAS_BOUNDS.left) / 8;
    const cellHeight = (GAS_BOUNDS.bottom - GAS_BOUNDS.top) / 5;
    const spread: GasParticle[] = Array.from({ length: 80 }, (_, index) => {
      const cell = Math.floor(index / 2);
      return {
        x: GAS_BOUNDS.left + ((cell % 8) + 0.5) * cellWidth,
        y: GAS_BOUNDS.top + (Math.floor(cell / 8) + 0.5) * cellHeight,
        vx: 0,
        vy: 0,
        color: index % 2 === 0 ? 0 : 1,
      };
    });
    expect(mixingIndex(spread)).toBeGreaterThan(mixingIndex(balanced));
  });
});

describe('double pendulum', () => {
  it('conserves energy closely over a short RK4 integration', () => {
    let state: PendulumState = [2.1, 0, 2.5, 0];
    const initialEnergy = pendulumEnergy(state);
    for (let index = 0; index < 500; index += 1) {
      state = stepPendulum(state, 0.002);
    }
    expect(pendulumEnergy(state)).toBeCloseTo(initialEnergy, 5);
    const bobs = pendulumBobs(state);
    expect(Number.isFinite(bobs.second.x)).toBe(true);
    expect(Number.isFinite(bobs.second.y)).toBe(true);
  });
});

describe('logistic map', () => {
  it('matches a fixed point and stays bounded at rate four', () => {
    expect(logisticMap(0.5, 2)).toBe(0.5);
    const values = logisticSeries(4, 500);
    expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
  });

  it('describes the period-doubling regimes', () => {
    expect(logisticRegime(2.8)).toBe('One stable value');
    expect(logisticRegime(3.2)).toBe('A two-step rhythm');
    expect(logisticRegime(3.5)).toBe('A four-step rhythm');
    expect(logisticRegime(4)).toBe('Chaos—with windows of order');
  });
});
