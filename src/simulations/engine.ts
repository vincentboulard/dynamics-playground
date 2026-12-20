export const WORLD = { width: 800, height: 500 } as const;

export type Vec = { x: number; y: number };
export type BilliardShape = 'circle' | 'stadium';

export type BilliardParticle = {
  position: Vec;
  velocity: Vec;
  trail: Vec[];
};

export function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function billiardSignedDistance(point: Vec, shape: BilliardShape): number {
  if (shape === 'circle') {
    return Math.hypot(point.x - 400, point.y - 250) - 205;
  }

  // A capsule: a rectangle with a semicircle at either end.
  const qx = Math.abs(point.x - 400) - 140;
  const qy = Math.abs(point.y - 250);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    160
  );
}

function billiardNormal(point: Vec, shape: BilliardShape): Vec {
  if (shape === 'circle') {
    const dx = point.x - 400;
    const dy = point.y - 250;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
  }

  const epsilon = 0.01;
  const nx =
    billiardSignedDistance({ x: point.x + epsilon, y: point.y }, shape) -
    billiardSignedDistance({ x: point.x - epsilon, y: point.y }, shape);
  const ny =
    billiardSignedDistance({ x: point.x, y: point.y + epsilon }, shape) -
    billiardSignedDistance({ x: point.x, y: point.y - epsilon }, shape);
  const length = Math.hypot(nx, ny) || 1;
  return { x: nx / length, y: ny / length };
}

export function createBilliardParticles(
  count: number,
  shape: BilliardShape,
  seed = 41,
): BilliardParticle[] {
  const random = mulberry32(seed);
  const particles: BilliardParticle[] = [];

  for (let index = 0; index < count; index += 1) {
    let position = { x: 400, y: 250 };
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const candidate = {
        x: 90 + random() * 620,
        y: 70 + random() * 360,
      };
      if (billiardSignedDistance(candidate, shape) < -28) {
        position = candidate;
        break;
      }
    }
    const angle = random() * Math.PI * 2;
    const speed = 125 + random() * 65;
    particles.push({
      position,
      velocity: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      trail: [{ ...position }],
    });
  }
  return particles;
}

export function stepBilliardParticle(
  particle: BilliardParticle,
  shape: BilliardShape,
  dt: number,
  trailLimit = 85,
) {
  particle.position.x += particle.velocity.x * dt;
  particle.position.y += particle.velocity.y * dt;

  const distance = billiardSignedDistance(particle.position, shape);
  if (distance > 0) {
    const normal = billiardNormal(particle.position, shape);
    particle.position.x -= normal.x * (distance + 0.01);
    particle.position.y -= normal.y * (distance + 0.01);
    const outwardSpeed =
      particle.velocity.x * normal.x + particle.velocity.y * normal.y;
    if (outwardSpeed > 0) {
      particle.velocity.x -= 2 * outwardSpeed * normal.x;
      particle.velocity.y -= 2 * outwardSpeed * normal.y;
    }
  }

  particle.trail.push({ ...particle.position });
  if (particle.trail.length > trailLimit) {
    particle.trail.splice(0, particle.trail.length - trailLimit);
  }
}

export const GAS_RADIUS = 5;
export const GAS_BOUNDS = { left: 24, right: 776, top: 24, bottom: 476 };

export type GasParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: 0 | 1;
};

export function createGasParticles(count: number, seed = 19): GasParticle[] {
  const random = mulberry32(seed);
  const particles: GasParticle[] = [];
  const radius = GAS_RADIUS;

  for (let index = 0; index < count; index += 1) {
    const color = index % 2 === 0 ? 0 : 1;
    let placed = false;
    for (let attempt = 0; attempt < 2500 && !placed; attempt += 1) {
      const minX = color === 0 ? GAS_BOUNDS.left + radius : 400 + radius + 5;
      const maxX = color === 0 ? 400 - radius - 5 : GAS_BOUNDS.right - radius;
      const candidate = {
        x: minX + random() * Math.max(1, maxX - minX),
        y:
          GAS_BOUNDS.top +
          radius +
          random() * (GAS_BOUNDS.bottom - GAS_BOUNDS.top - 2 * radius),
      };
      const clear = particles.every(
        (other) =>
          Math.hypot(candidate.x - other.x, candidate.y - other.y) >=
          2 * radius + 1,
      );
      if (clear) {
        const angle = random() * Math.PI * 2;
        const speed = 75 + random() * 75;
        particles.push({
          ...candidate,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
        });
        placed = true;
      }
    }
  }
  return particles;
}

export function stepGasParticles(
  particles: GasParticle[],
  dt: number,
  dividerClosed: boolean,
) {
  const substeps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / substeps;
  const diameter = 2 * GAS_RADIUS;

  for (let step = 0; step < substeps; step += 1) {
    for (const particle of particles) {
      particle.x += particle.vx * h;
      particle.y += particle.vy * h;

      if (particle.x < GAS_BOUNDS.left + GAS_RADIUS) {
        particle.x = GAS_BOUNDS.left + GAS_RADIUS;
        particle.vx = Math.abs(particle.vx);
      } else if (particle.x > GAS_BOUNDS.right - GAS_RADIUS) {
        particle.x = GAS_BOUNDS.right - GAS_RADIUS;
        particle.vx = -Math.abs(particle.vx);
      }
      if (particle.y < GAS_BOUNDS.top + GAS_RADIUS) {
        particle.y = GAS_BOUNDS.top + GAS_RADIUS;
        particle.vy = Math.abs(particle.vy);
      } else if (particle.y > GAS_BOUNDS.bottom - GAS_RADIUS) {
        particle.y = GAS_BOUNDS.bottom - GAS_RADIUS;
        particle.vy = -Math.abs(particle.vy);
      }

      if (dividerClosed && particle.color === 0 && particle.x > 400 - GAS_RADIUS - 3) {
        particle.x = 400 - GAS_RADIUS - 3;
        particle.vx = -Math.abs(particle.vx);
      } else if (
        dividerClosed &&
        particle.color === 1 &&
        particle.x < 400 + GAS_RADIUS + 3
      ) {
        particle.x = 400 + GAS_RADIUS + 3;
        particle.vx = Math.abs(particle.vx);
      }
    }

    for (let first = 0; first < particles.length; first += 1) {
      for (let second = first + 1; second < particles.length; second += 1) {
        const a = particles[first];
        const b = particles[second];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distanceSquared = dx * dx + dy * dy;
        if (distanceSquared >= diameter * diameter) continue;

        let distance = Math.sqrt(distanceSquared);
        if (distance < 0.0001) {
          dx = 0.01;
          dy = 0;
          distance = 0.01;
          distanceSquared = distance * distance;
        }
        const nx = dx / distance;
        const ny = dy / distance;
        const overlap = diameter - distance;
        a.x -= (nx * overlap) / 2;
        a.y -= (ny * overlap) / 2;
        b.x += (nx * overlap) / 2;
        b.y += (ny * overlap) / 2;

        const relativeNormalSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relativeNormalSpeed < 0) {
          a.vx += relativeNormalSpeed * nx;
          a.vy += relativeNormalSpeed * ny;
          b.vx -= relativeNormalSpeed * nx;
          b.vy -= relativeNormalSpeed * ny;
        }
      }
    }
  }
}

export function mixingIndex(
  particles: GasParticle[],
  columns = 8,
  rows = 5,
): number {
  if (particles.length === 0) return 0;
  const cells = Array.from({ length: columns * rows }, () => ({
    total: 0,
    blue: 0,
  }));
  const cellWidth = (GAS_BOUNDS.right - GAS_BOUNDS.left) / columns;
  const cellHeight = (GAS_BOUNDS.bottom - GAS_BOUNDS.top) / rows;

  for (const particle of particles) {
    const column = Math.max(
      0,
      Math.min(columns - 1, Math.floor((particle.x - GAS_BOUNDS.left) / cellWidth)),
    );
    const row = Math.max(
      0,
      Math.min(rows - 1, Math.floor((particle.y - GAS_BOUNDS.top) / cellHeight)),
    );
    const cell = cells[row * columns + column];
    cell.total += 1;
    if (particle.color === 1) cell.blue += 1;
  }

  let entropy = 0;
  let totalVariation = 0;
  const expectedDensity = 1 / cells.length;
  for (const cell of cells) {
    totalVariation += Math.abs(cell.total / particles.length - expectedDensity);
    if (cell.total === 0) continue;
    const probability = cell.blue / cell.total;
    if (probability > 0) entropy -= cell.total * probability * Math.log(probability);
    if (probability < 1) {
      entropy -= cell.total * (1 - probability) * Math.log(1 - probability);
    }
  }
  const localBalance = entropy / (particles.length * Math.log(2));
  const maximumVariation = 2 * (1 - expectedDensity);
  const spatialSpread = 1 - totalVariation / maximumVariation;
  // Local color balance alone can be maximal in one crowded cell. Include
  // spatial evenness so the heuristic also rewards occupation of the whole box.
  const index = localBalance * (0.35 + 0.65 * spatialSpread);
  return Math.max(0, Math.min(1, index));
}

export type PendulumState = [number, number, number, number];

export function pendulumDerivative(state: PendulumState): PendulumState {
  const [theta1, omega1, theta2, omega2] = state;
  const delta = theta1 - theta2;
  const denominator = 4 - 2 * Math.cos(delta) ** 2;
  const acceleration1 =
    (-3 * Math.sin(theta1) -
      Math.sin(theta1 - 2 * theta2) -
      2 *
        Math.sin(delta) *
        (omega2 ** 2 + omega1 ** 2 * Math.cos(delta))) /
    denominator;
  const acceleration2 =
    (2 *
      Math.sin(delta) *
      (2 * omega1 ** 2 + 2 * Math.cos(theta1) + omega2 ** 2 * Math.cos(delta))) /
    denominator;
  return [omega1, acceleration1, omega2, acceleration2];
}

export function stepPendulum(state: PendulumState, dt: number): PendulumState {
  const add = (base: PendulumState, slope: PendulumState, scale: number): PendulumState => [
    base[0] + slope[0] * scale,
    base[1] + slope[1] * scale,
    base[2] + slope[2] * scale,
    base[3] + slope[3] * scale,
  ];
  const k1 = pendulumDerivative(state);
  const k2 = pendulumDerivative(add(state, k1, dt / 2));
  const k3 = pendulumDerivative(add(state, k2, dt / 2));
  const k4 = pendulumDerivative(add(state, k3, dt));
  return [
    state[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    state[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    state[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    state[3] + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
  ];
}

export function pendulumBobs(
  state: PendulumState,
  pivot = { x: 400, y: 82 },
  length = 155,
) {
  const first = {
    x: pivot.x + length * Math.sin(state[0]),
    y: pivot.y + length * Math.cos(state[0]),
  };
  const second = {
    x: first.x + length * Math.sin(state[2]),
    y: first.y + length * Math.cos(state[2]),
  };
  return { pivot, first, second };
}

export function pendulumEnergy(state: PendulumState): number {
  const [theta1, omega1, theta2, omega2] = state;
  const kinetic =
    omega1 ** 2 +
    0.5 * omega2 ** 2 +
    omega1 * omega2 * Math.cos(theta1 - theta2);
  const potential = -2 * Math.cos(theta1) - Math.cos(theta2);
  // Unit lengths, unit masses, and g = 1 match pendulumDerivative.
  return kinetic + potential;
}

export function logisticMap(value: number, rate: number): number {
  return rate * value * (1 - value);
}

export function logisticSeries(
  rate: number,
  length = 140,
  initial = 0.173,
): number[] {
  let value = initial;
  for (let index = 0; index < 150; index += 1) value = logisticMap(value, rate);
  const values: number[] = [];
  for (let index = 0; index < length; index += 1) {
    value = logisticMap(value, rate);
    values.push(value);
  }
  return values;
}

export function logisticRegime(rate: number): string {
  if (rate < 3) return 'One stable value';
  if (rate < 3.44949) return 'A two-step rhythm';
  if (rate < 3.54409) return 'A four-step rhythm';
  if (rate < 3.56995) return 'Cycles within cycles';
  return 'Chaos—with windows of order';
}

export type LorenzState = [number, number, number];

export const LORENZ_SIGMA = 10;
export const LORENZ_BETA = 8 / 3;
export const LORENZ_HOPF_RHO =
  (LORENZ_SIGMA * (LORENZ_SIGMA + LORENZ_BETA + 3)) /
  (LORENZ_SIGMA - LORENZ_BETA - 1);

export function lorenzDerivative(
  state: LorenzState,
  rho = 28,
  sigma = LORENZ_SIGMA,
  beta = LORENZ_BETA,
): LorenzState {
  const [x, y, z] = state;
  return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];
}

export function stepLorenz(
  state: LorenzState,
  dt: number,
  rho = 28,
  sigma = LORENZ_SIGMA,
  beta = LORENZ_BETA,
): LorenzState {
  const add = (base: LorenzState, slope: LorenzState, scale: number): LorenzState => [
    base[0] + slope[0] * scale,
    base[1] + slope[1] * scale,
    base[2] + slope[2] * scale,
  ];
  const derivative = (value: LorenzState) => lorenzDerivative(value, rho, sigma, beta);
  const k1 = derivative(state);
  const k2 = derivative(add(state, k1, dt / 2));
  const k3 = derivative(add(state, k2, dt / 2));
  const k4 = derivative(add(state, k3, dt));
  return [
    state[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    state[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    state[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
  ];
}

export function lorenzDistance(first: LorenzState, second: LorenzState): number {
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

export function lorenzRegime(rho: number): string {
  if (rho < 1) return 'Stable origin';
  if (rho === 1) return 'Pitchfork bifurcation';
  if (rho < LORENZ_HOPF_RHO) return 'Stable fixed points';
  return 'Unsteady—often chaotic';
}
