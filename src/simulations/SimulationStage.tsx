import { useEffect, useRef } from 'react';
import {
  GAS_BOUNDS,
  GAS_RADIUS,
  WORLD,
  createBilliardParticles,
  createGasParticles,
  logisticSeries,
  lorenzDistance,
  stepLorenz,
  LORENZ_BETA,
  pendulumBobs,
  pendulumEnergy,
  stepBilliardParticle,
  stepGasParticles,
  stepPendulum,
  mixingIndex,
  type BilliardParticle,
  type BilliardShape,
  type GasParticle,
  type LorenzState,
  type PendulumState,
  type Vec,
} from './engine';

export type ExperimentId = 'gas' | 'billiards' | 'pendulum' | 'logistic' | 'lorenz';

export type Telemetry = {
  time: number;
  metric: number;
  mixing: number;
  exploration: number;
  separation: number;
  energyDrift: number;
  period: number;
  iteration: number;
};

type SimulationStageProps = {
  experiment: ExperimentId;
  count: number;
  seed: number;
  shape: BilliardShape;
  rate: number;
  rayleigh: number;
  speed: number;
  playing: boolean;
  dividerOpen: boolean;
  resetKey: number;
  onTelemetry: (telemetry: Telemetry) => void;
};

const INK = '#eef2e9';
const MUTED = '#78918a';
const CORAL = '#ff8066';
const MINT = '#78dfb2';
const PARTICLE_COLORS = ['#ff8066', '#78dfb2', '#efc76e', '#9eb7ff', '#e7a6d9', '#f4f0df'];

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

function drawGrid(context: CanvasRenderingContext2D) {
  context.fillStyle = '#0c1716';
  context.fillRect(0, 0, WORLD.width, WORLD.height);
  context.strokeStyle = 'rgba(160, 190, 178, 0.055)';
  context.lineWidth = 1;
  for (let x = 0; x <= WORLD.width; x += 40) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, WORLD.height);
    context.stroke();
  }
  for (let y = 0; y <= WORLD.height; y += 40) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WORLD.width, y);
    context.stroke();
  }
}

function drawGas(
  context: CanvasRenderingContext2D,
  particles: GasParticle[],
  dividerOpen: boolean,
) {
  drawGrid(context);
  roundedRect(
    context,
    GAS_BOUNDS.left,
    GAS_BOUNDS.top,
    GAS_BOUNDS.right - GAS_BOUNDS.left,
    GAS_BOUNDS.bottom - GAS_BOUNDS.top,
    18,
  );
  context.fillStyle = 'rgba(20, 39, 35, 0.82)';
  context.fill();
  context.strokeStyle = 'rgba(190, 216, 204, 0.28)';
  context.lineWidth = 2;
  context.stroke();

  context.save();
  roundedRect(
    context,
    GAS_BOUNDS.left,
    GAS_BOUNDS.top,
    GAS_BOUNDS.right - GAS_BOUNDS.left,
    GAS_BOUNDS.bottom - GAS_BOUNDS.top,
    18,
  );
  context.clip();
  for (const particle of particles) {
    const color = particle.color === 0 ? CORAL : MINT;
    context.strokeStyle = particle.color === 0 ? 'rgba(255,128,102,.22)' : 'rgba(120,223,178,.22)';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(particle.x, particle.y);
    context.lineTo(particle.x - particle.vx * 0.055, particle.y - particle.vy * 0.055);
    context.stroke();
    context.beginPath();
    context.arc(particle.x, particle.y, GAS_RADIUS, 0, Math.PI * 2);
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 12;
    context.fill();
    context.shadowBlur = 0;
    context.beginPath();
    context.arc(particle.x - 1.4, particle.y - 1.5, 1.4, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255,255,255,.65)';
    context.fill();
  }
  context.restore();

  if (!dividerOpen) {
    context.strokeStyle = 'rgba(238,242,233,.7)';
    context.lineWidth = 4;
    context.setLineDash([8, 8]);
    context.beginPath();
    context.moveTo(400, GAS_BOUNDS.top + 8);
    context.lineTo(400, GAS_BOUNDS.bottom - 8);
    context.stroke();
    context.setLineDash([]);
  }

  context.font = '500 11px "DM Mono", monospace';
  context.fillStyle = MUTED;
  context.fillText('COLOR A', 42, 48);
  context.fillText('COLOR B', 724, 48);
  context.textAlign = 'center';
  context.fillStyle = dividerOpen ? MINT : MUTED;
  context.fillText(dividerOpen ? 'DIVIDER OPEN' : 'DIVIDER CLOSED', 400, 498);
  context.textAlign = 'left';
}

function traceBilliardTable(context: CanvasRenderingContext2D, shape: BilliardShape) {
  context.beginPath();
  if (shape === 'circle') {
    context.arc(400, 250, 205, 0, Math.PI * 2);
    return;
  }
  context.moveTo(260, 90);
  context.lineTo(540, 90);
  context.arc(540, 250, 160, -Math.PI / 2, Math.PI / 2);
  context.lineTo(260, 410);
  context.arc(260, 250, 160, Math.PI / 2, (3 * Math.PI) / 2);
  context.closePath();
}

function drawBilliards(
  context: CanvasRenderingContext2D,
  particles: BilliardParticle[],
  shape: BilliardShape,
) {
  drawGrid(context);
  traceBilliardTable(context, shape);
  context.fillStyle = 'rgba(22, 42, 38, .88)';
  context.fill();
  context.strokeStyle = 'rgba(221, 234, 222, .55)';
  context.lineWidth = 3;
  context.stroke();

  context.save();
  traceBilliardTable(context, shape);
  context.clip();
  particles.forEach((particle, index) => {
    const color = PARTICLE_COLORS[index % PARTICLE_COLORS.length];
    if (particle.trail.length > 1) {
      context.beginPath();
      particle.trail.forEach((point, pointIndex) => {
        if (pointIndex === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.strokeStyle = color;
      context.globalAlpha = index === 0 ? 0.52 : 0.2;
      context.lineWidth = index === 0 ? 2 : 1.2;
      context.stroke();
      context.globalAlpha = 1;
    }
    context.beginPath();
    context.arc(particle.position.x, particle.position.y, index === 0 ? 6 : 4, 0, Math.PI * 2);
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = index === 0 ? 18 : 8;
    context.fill();
    context.shadowBlur = 0;
  });
  context.restore();

  context.font = '500 11px "DM Mono", monospace';
  context.fillStyle = MUTED;
  context.fillText(shape === 'circle' ? 'CIRCLE · ANGULAR MOMENTUM CONSERVED' : 'STADIUM · FOCUSING + DEFOCUSING', 28, 30);
  context.textAlign = 'right';
  context.fillText(`${particles.length} NON-INTERACTING PARTICLES`, 772, 480);
  context.textAlign = 'left';
}

function drawPendulum(
  context: CanvasRenderingContext2D,
  state: PendulumState,
  twin: PendulumState,
  trail: Vec[],
  twinTrail: Vec[],
) {
  drawGrid(context);
  const drawTrail = (points: Vec[], color: string) => {
    if (points.length < 2) return;
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.strokeStyle = color;
    context.globalAlpha = 0.42;
    context.lineWidth = 2;
    context.stroke();
    context.globalAlpha = 1;
  };
  drawTrail(trail, MINT);
  drawTrail(twinTrail, CORAL);

  const drawArm = (pendulumState: PendulumState, color: string, alpha: number) => {
    const { pivot, first, second } = pendulumBobs(pendulumState);
    context.globalAlpha = alpha;
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(pivot.x, pivot.y);
    context.lineTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.stroke();
    for (const [point, radius] of [[first, 13], [second, 17]] as const) {
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fillStyle = color;
      context.shadowColor = color;
      context.shadowBlur = 20;
      context.fill();
      context.shadowBlur = 0;
      context.beginPath();
      context.arc(point.x - 4, point.y - 4, 3, 0, Math.PI * 2);
      context.fillStyle = 'rgba(255,255,255,.55)';
      context.fill();
    }
    context.beginPath();
    context.arc(pivot.x, pivot.y, 7, 0, Math.PI * 2);
    context.fillStyle = INK;
    context.fill();
    context.globalAlpha = 1;
  };
  drawArm(state, MINT, 0.9);
  drawArm(twin, CORAL, 0.72);

  context.font = '500 11px "DM Mono", monospace';
  context.fillStyle = MINT;
  context.fillText('ORIGINAL', 28, 32);
  context.fillStyle = CORAL;
  context.fillText('TWIN · Δθ = 0.001', 28, 50);
  context.fillStyle = MUTED;
  context.textAlign = 'right';
  context.fillText('SAME LAWS · ALMOST THE SAME START', 772, 480);
  context.textAlign = 'left';
}

function drawLogistic(
  context: CanvasRenderingContext2D,
  values: number[],
  cursor: number,
  rate: number,
) {
  drawGrid(context);
  const left = { x: 62, y: 62, width: 370, height: 340 };
  const right = { x: 500, y: 62, width: 242, height: 340 };
  context.font = '500 11px "DM Mono", monospace';
  context.fillStyle = INK;
  context.fillText('ONE VALUE, ITERATED', left.x, 36);
  context.fillText('THE BIG PICTURE', right.x, 36);
  context.fillStyle = MUTED;
  context.fillText('xₙ over time', left.x, 54);
  context.fillText('long-term x vs growth rate r', right.x, 54);

  for (const plot of [left, right]) {
    context.strokeStyle = 'rgba(180,205,194,.16)';
    context.lineWidth = 1;
    context.strokeRect(plot.x, plot.y, plot.width, plot.height);
    for (let index = 1; index < 4; index += 1) {
      const y = plot.y + (plot.height * index) / 4;
      context.beginPath();
      context.moveTo(plot.x, y);
      context.lineTo(plot.x + plot.width, y);
      context.stroke();
    }
  }

  const visible = Math.max(2, Math.min(values.length, Math.floor(cursor) + 1));
  context.beginPath();
  for (let index = 0; index < visible; index += 1) {
    const x = left.x + (index / Math.max(1, values.length - 1)) * left.width;
    const y = left.y + (1 - values[index]) * left.height;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.strokeStyle = MINT;
  context.lineWidth = 2;
  context.stroke();
  for (let index = 0; index < visible; index += 1) {
    const x = left.x + (index / Math.max(1, values.length - 1)) * left.width;
    const y = left.y + (1 - values[index]) * left.height;
    context.beginPath();
    context.arc(x, y, 2.2, 0, Math.PI * 2);
    context.fillStyle = MINT;
    context.fill();
  }

  context.fillStyle = 'rgba(120,223,178,.32)';
  for (let index = 0; index <= 280; index += 1) {
    const sampleRate = 2.5 + (index / 280) * 1.5;
    const samples = logisticSeries(sampleRate, 42, 0.173);
    const x = right.x + (index / 280) * right.width;
    for (const value of samples) {
      const y = right.y + (1 - value) * right.height;
      context.fillRect(x, y, 1.15, 1.15);
    }
  }
  const rateX = right.x + ((rate - 2.5) / 1.5) * right.width;
  context.strokeStyle = CORAL;
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(rateX, right.y);
  context.lineTo(rateX, right.y + right.height);
  context.stroke();
  const currentValues = logisticSeries(rate, 80, 0.173);
  context.fillStyle = CORAL;
  for (const value of currentValues) {
    const y = right.y + (1 - value) * right.height;
    context.beginPath();
    context.arc(rateX, y, 2.4, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = MUTED;
  context.font = '400 10px "DM Mono", monospace';
  context.fillText('0', left.x - 18, left.y + left.height + 4);
  context.fillText('1', left.x - 18, left.y + 4);
  context.fillText('2.5', right.x, right.y + right.height + 22);
  context.textAlign = 'center';
  context.fillText('4.0', right.x + right.width, right.y + right.height + 22);
  context.fillStyle = CORAL;
  context.fillText(`r = ${rate.toFixed(3)}`, rateX, right.y + right.height + 40);
  context.textAlign = 'left';
}

function drawLorenz(
  context: CanvasRenderingContext2D,
  trail: LorenzState[],
  twinTrail: LorenzState[],
  state: LorenzState,
  twin: LorenzState,
  time: number,
  rho: number,
) {
  drawGrid(context);
  const angle = 0.55 + time * 0.12;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  let maxRadius = 1;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of trail) {
    maxRadius = Math.max(maxRadius, Math.hypot(point[0], point[1]));
    minZ = Math.min(minZ, point[2]);
    maxZ = Math.max(maxZ, point[2]);
  }
  if (!Number.isFinite(minZ)) {
    minZ = 0;
    maxZ = 50;
  }
  const middleZ = (minZ + maxZ) / 2;
  const zRange = Math.max(10, maxZ - minZ);
  const horizontalScale = Math.min(9, 280 / maxRadius);
  const verticalScale = Math.min(7, 300 / zRange);
  const project = (point: LorenzState) => {
    const rotatedX = point[0] * cosine - point[1] * sine;
    const rotatedY = point[0] * sine + point[1] * cosine;
    return {
      x: 400 + rotatedX * horizontalScale,
      y: 265 - (point[2] - middleZ) * verticalScale + rotatedY * verticalScale * 0.28,
    };
  };

  const axisBottom = project([0, 0, minZ]);
  const axisTop = project([0, 0, maxZ]);
  context.strokeStyle = 'rgba(239,199,110,.2)';
  context.lineWidth = 1;
  context.setLineDash([4, 7]);
  context.beginPath();
  context.moveTo(axisBottom.x, axisBottom.y);
  context.lineTo(axisTop.x, axisTop.y);
  context.stroke();
  context.setLineDash([]);

  if (rho > 1) {
    const coordinate = Math.sqrt(LORENZ_BETA * (rho - 1));
    context.strokeStyle = 'rgba(239,199,110,.65)';
    context.lineWidth = 1.5;
    for (const sign of [-1, 1]) {
      const point = project([sign * coordinate, sign * coordinate, rho - 1]);
      context.beginPath();
      context.arc(point.x, point.y, 6, 0, Math.PI * 2);
      context.stroke();
    }
  }

  const trace = (points: LorenzState[], color: string, alpha: number, width: number) => {
    if (points.length < 2) return;
    context.beginPath();
    points.forEach((point, index) => {
      const projected = project(point);
      if (index === 0) context.moveTo(projected.x, projected.y);
      else context.lineTo(projected.x, projected.y);
    });
    context.strokeStyle = color;
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.lineJoin = 'round';
    context.stroke();
    context.globalAlpha = 1;
  };
  trace(trail, MINT, 0.46, 1.5);
  trace(twinTrail, CORAL, 0.36, 1.2);

  const drawHead = (point: LorenzState, color: string, radius: number) => {
    const projected = project(point);
    context.beginPath();
    context.arc(projected.x, projected.y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.fill();
    context.shadowBlur = 0;
  };
  drawHead(state, MINT, 6);
  drawHead(twin, CORAL, 4.5);

  context.font = '500 11px "DM Mono", monospace';
  context.fillStyle = INK;
  context.fillText(`LORENZ FLOW · ρ = ${rho.toFixed(1)}`, 28, 32);
  context.fillStyle = MINT;
  context.fillText('ORIGINAL', 28, 52);
  context.fillStyle = CORAL;
  context.fillText('TWIN · Δx₀ = 10⁻⁶', 112, 52);
  context.fillStyle = MUTED;
  context.fillText('σ = 10 · β = 8/3', 28, 480);
  context.textAlign = 'right';
  context.fillText('ROTATING 3D PROJECTION', 772, 480);
  context.textAlign = 'left';
}

function detectPeriod(values: number[]): number {
  if (values.length < 40) return 0;
  const recent = values.slice(-48);
  for (let period = 1; period <= 16; period += 1) {
    let matches = true;
    for (let index = period; index < recent.length; index += 1) {
      if (Math.abs(recent[index] - recent[index - period]) > 0.0002) {
        matches = false;
        break;
      }
    }
    if (matches) return period;
  }
  return 0;
}

export default function SimulationStage({
  experiment,
  count,
  seed,
  shape,
  rate,
  rayleigh,
  speed,
  playing,
  dividerOpen,
  resetKey,
  onTelemetry,
}: SimulationStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const dividerRef = useRef(dividerOpen);
  const telemetryRef = useRef(onTelemetry);
  playingRef.current = playing;
  speedRef.current = speed;
  dividerRef.current = dividerOpen;
  telemetryRef.current = onTelemetry;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let gas: GasParticle[] = [];
    let billiards: BilliardParticle[] = [];
    let pendulum: PendulumState = [2.1, 0, 2.5, 0];
    let twin: PendulumState = [2.101, 0, 2.5, 0];
    let trail: Vec[] = [];
    let twinTrail: Vec[] = [];
    let logisticValues: number[] = [];
    let logisticCursor = 0;
    let lorenz: LorenzState = [-8, 8, 27];
    let lorenzTwin: LorenzState = [-8, 8, 27];
    let lorenzTrail: LorenzState[] = [];
    let lorenzTwinTrail: LorenzState[] = [];
    let time = 0;
    let exploration = 0;
    let initialEnergy = pendulumEnergy(pendulum);
    const visited = new Set<string>();

    if (experiment === 'gas') gas = createGasParticles(count, seed);
    if (experiment === 'billiards') billiards = createBilliardParticles(count, shape, seed);
    if (experiment === 'logistic') logisticValues = logisticSeries(rate, 180);
    if (experiment === 'lorenz') {
      let warm: LorenzState = [-8, 8, 27];
      for (let index = 0; index < 1800; index += 1) {
        warm = stepLorenz(warm, 0.005, rayleigh);
        if (index % 3 === 0) lorenzTrail.push([warm[0], warm[1], warm[2]]);
      }
      lorenzTrail = lorenzTrail.slice(-900);
      lorenz = [warm[0], warm[1], warm[2]];
      lorenzTwin = [warm[0] + 1e-6, warm[1], warm[2]];
      lorenzTwinTrail = lorenzTrail.map((point) => [point[0], point[1], point[2]]);
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(bounds.width * ratio));
      canvas.height = Math.max(1, Math.round(bounds.height * ratio));
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let animationFrame = 0;
    let previous = performance.now();
    let lastSample = 0;

    const emit = () => {
      const mixing = experiment === 'gas' ? mixingIndex(gas) : 0;
      const separation =
        experiment === 'pendulum'
          ? Math.hypot(pendulum[0] - twin[0], pendulum[2] - twin[2])
          : experiment === 'lorenz'
            ? lorenzDistance(lorenz, lorenzTwin)
            : 0;
      const iteration = Math.max(0, Math.min(logisticValues.length - 1, Math.floor(logisticCursor)));
      const currentValue = logisticValues[iteration] ?? 0;
      const metric =
        experiment === 'gas'
          ? mixing
          : experiment === 'billiards'
            ? exploration
            : experiment === 'pendulum' || experiment === 'lorenz'
              ? Math.log10(Math.max(separation, 1e-12))
              : currentValue;
      telemetryRef.current({
        time,
        metric,
        mixing,
        exploration,
        separation,
        energyDrift:
          experiment === 'pendulum'
            ? Math.abs((pendulumEnergy(pendulum) - initialEnergy) / Math.max(1, Math.abs(initialEnergy)))
            : 0,
        period: experiment === 'logistic' ? detectPeriod(logisticValues.slice(0, iteration + 1)) : 0,
        iteration,
      });
    };

    const frame = (now: number) => {
      const realDt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
      previous = now;
      const dt = realDt * speedRef.current;

      if (playingRef.current && dt > 0) {
        time += dt;
        if (experiment === 'gas') {
          stepGasParticles(gas, dt, !dividerRef.current);
        } else if (experiment === 'billiards') {
          const substeps = Math.max(1, Math.ceil(dt / 0.008));
          for (let step = 0; step < substeps; step += 1) {
            for (const particle of billiards) stepBilliardParticle(particle, shape, dt / substeps);
          }
          const first = billiards[0];
          if (first) {
            const column = Math.max(0, Math.min(15, Math.floor(first.position.x / 50)));
            const row = Math.max(0, Math.min(9, Math.floor(first.position.y / 50)));
            visited.add(`${column}:${row}`);
            exploration = visited.size / 160;
          }
        } else if (experiment === 'pendulum') {
          const substeps = Math.max(1, Math.ceil(dt / 0.004));
          for (let step = 0; step < substeps; step += 1) {
            pendulum = stepPendulum(pendulum, dt / substeps);
            twin = stepPendulum(twin, dt / substeps);
          }
          trail.push(pendulumBobs(pendulum).second);
          twinTrail.push(pendulumBobs(twin).second);
          if (trail.length > 260) trail.splice(0, trail.length - 260);
          if (twinTrail.length > 260) twinTrail.splice(0, twinTrail.length - 260);
        } else if (experiment === 'lorenz') {
          const substeps = Math.max(1, Math.ceil(dt / 0.004));
          for (let step = 0; step < substeps; step += 1) {
            lorenz = stepLorenz(lorenz, dt / substeps, rayleigh);
            lorenzTwin = stepLorenz(lorenzTwin, dt / substeps, rayleigh);
          }
          lorenzTrail.push([lorenz[0], lorenz[1], lorenz[2]]);
          lorenzTwinTrail.push([lorenzTwin[0], lorenzTwin[1], lorenzTwin[2]]);
          if (lorenzTrail.length > 1400) lorenzTrail.splice(0, lorenzTrail.length - 1400);
          if (lorenzTwinTrail.length > 1400) {
            lorenzTwinTrail.splice(0, lorenzTwinTrail.length - 1400);
          }
        } else {
          logisticCursor = Math.min(logisticValues.length - 1, logisticCursor + dt * 28);
        }
      }

      const scaleX = canvas.width / WORLD.width;
      const scaleY = canvas.height / WORLD.height;
      context.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      context.clearRect(0, 0, WORLD.width, WORLD.height);
      if (experiment === 'gas') drawGas(context, gas, dividerRef.current);
      else if (experiment === 'billiards') drawBilliards(context, billiards, shape);
      else if (experiment === 'pendulum') drawPendulum(context, pendulum, twin, trail, twinTrail);
      else if (experiment === 'lorenz') {
        drawLorenz(context, lorenzTrail, lorenzTwinTrail, lorenz, lorenzTwin, time, rayleigh);
      } else drawLogistic(context, logisticValues, logisticCursor, rate);

      if (now - lastSample > 120) {
        emit();
        lastSample = now;
      }
      animationFrame = requestAnimationFrame(frame);
    };

    emit();
    animationFrame = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
    };
  }, [experiment, count, seed, shape, rate, rayleigh, resetKey]);

  const labels: Record<ExperimentId, string> = {
    gas: 'Animated two-color particle gas with elastic collisions and an optional divider',
    billiards: `Animated particles reflecting inside a ${shape} billiard table with trajectory trails`,
    pendulum: 'Two double pendulums beginning with almost identical initial conditions',
    logistic: 'Logistic map time series and bifurcation diagram with the selected growth rate highlighted',
    lorenz: 'Rotating three-dimensional Lorenz attractor with original and nearly identical twin trajectories',
  };

  return (
    <canvas
      ref={canvasRef}
      className="simulation-canvas"
      role="img"
      aria-label={labels[experiment]}
    >
      {labels[experiment]}
    </canvas>
  );
}
