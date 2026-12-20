import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CircleDot,
  FlaskConical,
  Code2,
  Info,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import SimulationStage, {
  type ExperimentId,
  type Telemetry,
} from './simulations/SimulationStage';
import { logisticRegime, lorenzRegime, type BilliardShape } from './simulations/engine';

const REPOSITORY_URL = 'https://github.com/vincentboulard/dynamics-playground';

const EXPERIMENTS: Record<
  ExperimentId,
  {
    number: string;
    short: string;
    subtitle: string;
    title: string;
    description: string;
    badge: string;
    noticeTitle: string;
    notices: string[];
    metricLabel: string;
    historyLabel: string;
    caption: string;
    icon: typeof Waves;
  }
> = {
  gas: {
    number: '01',
    short: 'Particle gas',
    subtitle: 'Mixing',
    title: 'Let them mingle.',
    description: 'Two colors begin in separate chambers. Remove the divider and watch individual collisions create collective order.',
    badge: 'MIXING',
    noticeTitle: 'What to notice',
    notices: ['Open the divider, then follow one color.', 'Local balance can rise while the motion stays deterministic.'],
    metricLabel: 'heuristic mixing index',
    historyLabel: 'Mixing index over time',
    caption: 'Elastic collisions · equal masses · no external forces',
    icon: Waves,
  },
  billiards: {
    number: '02',
    short: 'Billiards',
    subtitle: 'Order vs chaos',
    title: 'A table changes everything.',
    description: 'Straight lines and perfect reflections are simple rules. The shape of the boundary decides whether the future stays predictable.',
    badge: 'ORDER / CHAOS',
    noticeTitle: 'What to notice',
    notices: ['Compare the circle with the stadium.', 'Trails reveal invariant curves—or restless exploration.'],
    metricLabel: 'of the grid visited',
    historyLabel: 'Finite-time table coverage',
    caption: 'Specular reflection · constant speed · non-interacting particles',
    icon: CircleDot,
  },
  pendulum: {
    number: '03',
    short: 'Double pendulum',
    subtitle: 'Sensitivity',
    title: 'Almost the same. Not quite.',
    description: 'Two pendulums obey identical equations. Their starting angles differ by only 0.001 radians—about the width of a thought.',
    badge: 'SENSITIVE DEPENDENCE',
    noticeTitle: 'What to notice',
    notices: ['Watch the twins agree, then suddenly disagree.', 'A tiny initial difference can grow exponentially.'],
    metricLabel: 'radians between twins',
    historyLabel: 'log₁₀ angular separation',
    caption: 'Equal lengths and masses · RK4 integration · energy conserved approximately',
    icon: Orbit,
  },
  logistic: {
    number: '04',
    short: 'Logistic map',
    subtitle: 'Period doubling',
    title: 'Simple rule. Rich worlds.',
    description: 'Repeat one quadratic rule. As the growth rate changes, a fixed point becomes a rhythm, then a cascade of rhythms—and sometimes chaos.',
    badge: 'PERIOD DOUBLING',
    noticeTitle: 'What to notice',
    notices: ['Sweep r slowly through 3, 3.45, and 3.57.', 'Chaotic bands contain unexpected windows of order.'],
    metricLabel: 'latest iterate xₙ',
    historyLabel: 'Recent iterates',
    caption: 'xₙ₊₁ = r xₙ(1 − xₙ) · transient discarded · deterministic iteration',
    icon: Activity,
  },
  lorenz: {
    number: '05',
    short: 'Lorenz attractor',
    subtitle: 'Strange attractor',
    title: 'A butterfly made of equations.',
    description: 'Three coupled equations trace an intricate butterfly. Change the Rayleigh number ρ and watch steady flow give way to restless looping.',
    badge: 'DETERMINISTIC CHAOS',
    noticeTitle: 'What to notice',
    notices: ['Try ρ = 14, then return to the classic value ρ = 28.', 'The coral twin starts only 10⁻⁶ away, yet its future can diverge.'],
    metricLabel: '3D distance between twins',
    historyLabel: 'log₁₀ separation over time',
    caption: 'σ = 10 · β = 8/3 · RK4 integration · twin nudged by Δx₀ = 10⁻⁶',
    icon: Wind,
  },
};

const EMPTY_TELEMETRY: Telemetry = {
  time: 0,
  metric: 0,
  mixing: 0,
  exploration: 0,
  separation: 0,
  energyDrift: 0,
  period: 0,
  iteration: 0,
};

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const points = useMemo(() => {
    if (values.length < 2) return '';
    const minimum = Math.min(...values);
    const maximum = Math.max(...values);
    const range = maximum - minimum || 1;
    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * 260;
        const y = 72 - ((value - minimum) / range) * 58;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [values]);

  return (
    <svg className="sparkline" viewBox="0 0 260 82" role="img" aria-label="Recent values of the live diagnostic">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 18H260M0 41H260M0 64H260" className="spark-grid" />
      {points && <polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      {points && <polygon points={`0,82 ${points} 260,82`} fill="url(#spark-fill)" stroke="none" />}
    </svg>
  );
}

function ConceptGraphic({ type }: { type: 'mixing' | 'ergodic' | 'chaos' | 'invariant' }) {
  if (type === 'mixing') {
    return (
      <svg viewBox="0 0 240 110" aria-hidden="true">
        <path d="M15 20H225M15 55H225M15 90H225" className="concept-grid" />
        {[[35, 30], [65, 75], [95, 42], [125, 82], [155, 28], [190, 62]].map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r="7" className={index % 2 ? 'dot-mint' : 'dot-coral'} />
        ))}
        <path d="M25 92C70 20 140 110 215 25" className="concept-line" />
      </svg>
    );
  }
  if (type === 'ergodic') {
    return (
      <svg viewBox="0 0 240 110" aria-hidden="true">
        <rect x="18" y="12" width="204" height="86" rx="14" className="concept-box" />
        <path d="M35 75C45 15 90 100 110 40S175 15 205 70" className="concept-line" />
        {[[48, 55], [82, 32], [112, 74], [148, 43], [188, 66]].map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r="4" className="dot-mint" />
        ))}
      </svg>
    );
  }
  if (type === 'chaos') {
    return (
      <svg viewBox="0 0 240 110" aria-hidden="true">
        <path d="M15 55H55" className="concept-line" />
        <path d="M55 55C85 55 70 15 110 15S135 95 175 95 190 45 225 45" className="concept-line coral-stroke" />
        <path d="M55 55C85 55 75 95 110 95S140 20 175 20 195 65 225 65" className="concept-line mint-stroke" />
        <circle cx="55" cy="55" r="6" className="dot-gold" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 110" aria-hidden="true">
      {[22, 38, 54].map((radius) => <ellipse key={radius} cx="120" cy="55" rx={radius * 2.5} ry={radius} className="concept-box" />)}
      <circle cx="120" cy="55" r="7" className="dot-coral" />
      <circle cx="205" cy="55" r="5" className="dot-mint" />
    </svg>
  );
}

export default function App() {
  const [experiment, setExperiment] = useState<ExperimentId>('gas');
  const [playing, setPlaying] = useState(true);
  const [counts, setCounts] = useState<Record<'gas' | 'billiards', number>>({ gas: 72, billiards: 18 });
  const [speed, setSpeed] = useState(1);
  const [seed, setSeed] = useState(19);
  const [shape, setShape] = useState<BilliardShape>('stadium');
  const [rate, setRate] = useState(3.7);
  const [rayleigh, setRayleigh] = useState(28);
  const [dividerOpen, setDividerOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [telemetry, setTelemetry] = useState<Telemetry>(EMPTY_TELEMETRY);
  const [history, setHistory] = useState<number[]>([]);

  const content = EXPERIMENTS[experiment];
  const count = experiment === 'billiards' ? counts.billiards : counts.gas;

  useEffect(() => {
    setHistory([]);
    setTelemetry(EMPTY_TELEMETRY);
  }, [experiment, count, seed, shape, rate, rayleigh, resetKey]);

  const handleTelemetry = useCallback((next: Telemetry) => {
    setTelemetry(next);
    setHistory((previous) => [...previous.slice(-59), next.metric]);
  }, []);

  const selectExperiment = (id: ExperimentId) => {
    setExperiment(id);
    setPlaying(true);
  };

  const reset = () => {
    setResetKey((key) => key + 1);
    setPlaying(true);
  };

  const newSeed = () => {
    setSeed((current) => current + 17);
    setPlaying(true);
  };

  const metricValue = () => {
    if (experiment === 'gas') return `${Math.round(telemetry.mixing * 100)}%`;
    if (experiment === 'billiards') return `${Math.round(telemetry.exploration * 100)}%`;
    if (experiment === 'pendulum' || experiment === 'lorenz') {
      return telemetry.separation.toExponential(2);
    }
    if (telemetry.period > 0) return `Period ${telemetry.period}`;
    return telemetry.iteration > 35 ? 'Aperiodic' : 'Settling…';
  };

  const badge = experiment === 'billiards'
    ? shape === 'circle' ? 'INTEGRABLE' : 'CHAOTIC'
    : experiment === 'logistic'
      ? logisticRegime(rate).toUpperCase()
      : experiment === 'lorenz'
        ? lorenzRegime(rayleigh).toUpperCase()
        : content.badge;

  const scrollToLab = (id: ExperimentId = experiment) => {
    selectExperiment(id);
    document.getElementById('laboratory')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Dynamics Playground home">
          <span className="brand-mark"><Orbit size={25} strokeWidth={1.5} /></span>
          <span>dynamics<br /><strong>playground</strong></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#laboratory">Laboratory</a>
          <a href="#field-notes">Field notes</a>
          <a href="#about">About</a>
        </nav>
        <a className="github-link" href={REPOSITORY_URL} target="_blank" rel="noreferrer">
          <Code2 size={17} /> <span>GitHub</span> <ArrowUpRight size={15} />
        </a>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="live-dot" /> AN INTERACTIVE ATLAS OF MOTION</div>
            <h1>Order is only<br /><em>half the story.</em></h1>
            <p className="hero-intro">
              Step inside a world where simple rules produce surprising behavior.
              Mix particles, bend trajectories, and discover the delicate border between predictability and chaos.
            </p>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => scrollToLab('gas')}>
                Start experimenting <ArrowDown size={17} />
              </button>
              <a className="text-link" href="#field-notes">What am I looking at? <ArrowRight size={16} /></a>
            </div>
            <div className="hero-meta">
              <span><strong>05</strong> live experiments</span>
              <span><strong>∞</strong> questions to ask</span>
              <span><strong>0</strong> equations required</span>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="visual-orbit-label">A SMALL CHANGE<br />A DIFFERENT FUTURE</div>
            <svg viewBox="0 0 600 520" className="orbit-art">
              <defs>
                <radialGradient id="core-glow">
                  <stop offset="0%" stopColor="#efc76e" stopOpacity=".8" />
                  <stop offset="100%" stopColor="#efc76e" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="trajectory-gradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#78dfb2" />
                  <stop offset="100%" stopColor="#ff8066" />
                </linearGradient>
              </defs>
              <circle cx="310" cy="260" r="130" fill="url(#core-glow)" opacity=".18" />
              <g className="orbit-rings">
                <ellipse cx="310" cy="260" rx="235" ry="104" transform="rotate(-24 310 260)" />
                <ellipse cx="310" cy="260" rx="190" ry="78" transform="rotate(38 310 260)" />
                <ellipse cx="310" cy="260" rx="125" ry="190" transform="rotate(58 310 260)" />
                <circle cx="310" cy="260" r="72" />
              </g>
              <path className="hero-trajectory trail-one" d="M74 371C130 120 270 90 338 188S480 430 542 180" />
              <path className="hero-trajectory trail-two" d="M82 390C170 180 260 130 350 220S455 390 530 220" />
              <path className="hero-trajectory trail-three" d="M120 420C180 250 300 170 370 260S450 350 510 300" />
              <circle cx="310" cy="260" r="13" className="hero-core" />
              <circle cx="310" cy="260" r="28" className="hero-core-ring" />
              <circle cx="112" cy="262" r="8" className="hero-dot mint-fill orbit-dot-one" />
              <circle cx="466" cy="148" r="7" className="hero-dot coral-fill orbit-dot-two" />
              <circle cx="388" cy="408" r="6" className="hero-dot gold-fill orbit-dot-three" />
              <circle cx="542" cy="180" r="5" className="hero-dot coral-fill" />
            </svg>
            <div className="floating-note note-top"><span>01</span> deterministic rules</div>
            <div className="floating-note note-bottom"><span>?</span> unpredictable outcomes</div>
            <div className="visual-coordinate">x₀ + ε<br /><span>→</span> x(t)</div>
          </div>
        </section>

        <section className="lab-section" id="laboratory">
          <div className="section-heading">
            <div>
              <div className="eyebrow">01 / THE LABORATORY</div>
              <h2>Choose a rule.<br /><em>Watch a world unfold.</em></h2>
            </div>
            <p>Don’t just watch. Change the conditions, follow a particle, and see how the story changes. Every experiment runs live in your browser.</p>
          </div>

          <div className="experiment-tabs" role="tablist" aria-label="Choose an experiment">
            {(Object.keys(EXPERIMENTS) as ExperimentId[]).map((id) => {
              const item = EXPERIMENTS[id];
              const Icon = item.icon;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={experiment === id}
                  className={`experiment-tab ${experiment === id ? 'active' : ''}`}
                  onClick={() => selectExperiment(id)}
                >
                  <span className="tab-number">{item.number}</span>
                  <Icon size={21} strokeWidth={1.6} />
                  <span><strong>{item.short}</strong><small>{item.subtitle}</small></span>
                </button>
              );
            })}
          </div>

          <div className="lab-grid">
            <aside className="control-panel">
              <div className="panel-kicker">EXPERIMENT {content.number}</div>
              <h3>{content.title}</h3>
              <p className="control-description">{content.description}</p>

              <div className="control-divider" />

              {(experiment === 'gas' || experiment === 'billiards') && (
                <div className="control-group">
                  <div className="control-label"><label htmlFor="particle-count">Number of particles</label><output htmlFor="particle-count">{count}</output></div>
                  <input
                    id="particle-count"
                    type="range"
                    min={experiment === 'gas' ? 20 : 1}
                    max={experiment === 'gas' ? 140 : 36}
                    step={experiment === 'gas' ? 2 : 1}
                    value={count}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setCounts((previous) => experiment === 'gas'
                        ? { ...previous, gas: value }
                        : { ...previous, billiards: value });
                    }}
                  />
                  <span className="range-labels"><span>few</span><span>many</span></span>
                </div>
              )}

              {experiment === 'gas' && (
                <div className="control-group">
                  <span className="control-label">Central divider</span>
                  <button
                    className={`toggle-control ${dividerOpen ? 'is-open' : ''}`}
                    onClick={() => setDividerOpen((open) => !open)}
                    aria-pressed={dividerOpen}
                  >
                    <span className="toggle-track"><span /></span>
                    {dividerOpen ? 'Open — colors can mix' : 'Closed — colors separated'}
                  </button>
                </div>
              )}

              {experiment === 'billiards' && (
                <div className="control-group">
                  <span className="control-label">Table shape</span>
                  <div className="segmented-control">
                    {(['circle', 'stadium'] as BilliardShape[]).map((option) => (
                      <button
                        key={option}
                        className={shape === option ? 'selected' : ''}
                        onClick={() => setShape(option)}
                        aria-pressed={shape === option}
                      >
                        {option === 'circle' ? 'Circle' : 'Stadium'}
                      </button>
                    ))}
                  </div>
                  <p className="control-hint">{shape === 'circle' ? 'Regular, with a conserved quantity.' : 'Unpredictable, with focusing arcs.'}</p>
                </div>
              )}

              {experiment === 'pendulum' && (
                <div className="control-group twin-control">
                  <span className="control-label">Initial separation</span>
                  <strong>Δθ₀ = 0.001 rad</strong>
                  <div className="twin-legend"><span className="legend-dot mint-bg" /> original <span className="legend-dot coral-bg" /> twin</div>
                  <p className="control-hint">The equations and parameters are identical. Only the first angle differs.</p>
                </div>
              )}

              {experiment === 'lorenz' && (
                <div className="control-group">
                  <div className="control-label"><label htmlFor="rayleigh-number">Rayleigh number ρ</label><output htmlFor="rayleigh-number">{rayleigh.toFixed(1)}</output></div>
                  <input id="rayleigh-number" type="range" min="0" max="40" step="0.1" value={rayleigh} onChange={(event) => setRayleigh(Number(event.target.value))} />
                  <span className="range-labels"><span>steady</span><span>unsteady</span></span>
                  <div className="twin-legend"><span className="legend-dot mint-bg" /> original <span className="legend-dot coral-bg" /> twin</div>
                  <p className="control-hint">{lorenzRegime(rayleigh)}. Gold rings mark fixed points when ρ &gt; 1; the twin starts just 10⁻⁶ away in x.</p>
                </div>
              )}

              {experiment === 'logistic' && (
                <div className="control-group">
                  <div className="control-label"><label htmlFor="growth-rate">Growth rate r</label><output htmlFor="growth-rate">{rate.toFixed(3)}</output></div>
                  <input id="growth-rate" type="range" min="2.5" max="4" step="0.001" value={rate} onChange={(event) => setRate(Number(event.target.value))} />
                  <span className="range-labels"><span>order</span><span>chaos</span></span>
                </div>
              )}

              <div className="control-group">
                <div className="control-label"><label htmlFor="simulation-speed">Simulation speed</label><output htmlFor="simulation-speed">{speed.toFixed(2)}×</output></div>
                <input id="simulation-speed" type="range" min="0.25" max="2" step="0.25" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
                <span className="range-labels"><span>slow</span><span>fast</span></span>
              </div>

              {(experiment === 'gas' || experiment === 'billiards') && (
                <button className="secondary-button full-width" onClick={newSeed}><Shuffle size={15} /> New initial conditions</button>
              )}

              <div className="playback-controls">
                <button className="play-button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause simulation' : 'Play simulation'}>
                  {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button className="reset-button" onClick={reset} aria-label="Reset simulation" title="Reset simulation"><RotateCcw size={18} /></button>
              </div>
            </aside>

            <section className="stage-column" aria-label="Live simulation">
              <div className="stage-topbar">
                <span className={`live-status ${playing ? '' : 'paused'}`}><span />{playing ? 'LIVE' : 'PAUSED'}</span>
                <span className="stage-experiment">{content.short.toUpperCase()} / {String(content.number).padStart(3, '0')}</span>
                <span className="stage-time">t = {formatTime(telemetry.time)}</span>
              </div>
              <div className="canvas-wrap">
                <SimulationStage
                  experiment={experiment}
                  count={count}
                  seed={seed}
                  shape={shape}
                  rate={rate}
                  rayleigh={rayleigh}
                  speed={speed}
                  playing={playing}
                  dividerOpen={dividerOpen}
                  resetKey={resetKey}
                  onTelemetry={handleTelemetry}
                />
                <div className="canvas-corner top-left" /><div className="canvas-corner top-right" />
                <div className="canvas-corner bottom-left" /><div className="canvas-corner bottom-right" />
              </div>
              <div className="stage-caption"><span>{content.caption}</span><span>800 × 500</span></div>
            </section>

            <aside className="insight-panel">
              <div className={`regime-badge ${experiment}`}>{badge}</div>
              <div className="metric-block">
                <span className="metric-value">{metricValue()}</span>
                <span className="metric-label">{content.metricLabel}</span>
              </div>
              <div className="history-block">
                <div className="history-heading"><span>{content.historyLabel}</span><Activity size={14} /></div>
                <Sparkline values={history} color={experiment === 'pendulum' || experiment === 'lorenz' ? '#ff8066' : '#78dfb2'} />
              </div>
              <div className="notice-block">
                <h4><Sparkles size={15} /> {content.noticeTitle}</h4>
                <ul>{content.notices.map((notice) => <li key={notice}>{notice}</li>)}</ul>
              </div>
              {experiment === 'pendulum' && (
                <div className="energy-readout">Relative energy drift <strong>{telemetry.energyDrift.toExponential(1)}</strong></div>
              )}
              {experiment === 'logistic' && (
                <div className="energy-readout">Iteration <strong>{telemetry.iteration + 1} / 180</strong></div>
              )}
              {experiment === 'lorenz' && (
                <div className="energy-readout">Volume contraction <strong>−(σ + 1 + β)</strong></div>
              )}
              <div className="honesty-note"><Info size={15} /><span>A visual clue, not a proof. Finite simulations cannot establish ergodicity.</span></div>
            </aside>
          </div>
        </section>

        <section className="butterfly-section">
          <div className="butterfly-copy">
            <div className="eyebrow">A GLIMPSE OF CHAOS</div>
            <h2>Same laws.<br /><em>Different destinies.</em></h2>
            <p>Chaos does not mean randomness. The rules remain exact. What changes is our ability to predict far ahead when the starting point is known only approximately.</p>
            <button className="light-button" onClick={() => scrollToLab('pendulum')}>Run the twin pendulums <ArrowUpRight size={17} /></button>
          </div>
          <div className="butterfly-art" aria-hidden="true">
            <svg viewBox="0 0 520 280">
              <path d="M20 140H100" className="butterfly-start" />
              <circle cx="100" cy="140" r="7" className="dot-gold" />
              <path d="M100 140C160 140 140 35 230 35S280 240 365 240 400 100 500 100" className="butterfly-path coral-stroke" />
              <path d="M100 140C160 140 150 245 230 245S290 45 365 45 410 180 500 180" className="butterfly-path mint-stroke" />
              <text x="20" y="125">Δ₀ = 10⁻³</text>
              <text x="390" y="80">future A</text>
              <text x="390" y="210">future B</text>
            </svg>
          </div>
        </section>

        <section className="field-notes" id="field-notes">
          <div className="section-heading compact">
            <div>
              <div className="eyebrow">02 / FIELD NOTES</div>
              <h2>Four ideas.<br /><em>One living subject.</em></h2>
            </div>
            <p>A small vocabulary for reading the experiments. No formal background needed—just curiosity and a willingness to look twice.</p>
          </div>
          <div className="concept-grid-layout">
            <article className="concept-card">
              <div className="concept-number">01</div><ConceptGraphic type="mixing" />
              <h3>Mixing</h3><p>Ingredients begin separated and become thoroughly stirred. Neighboring regions come to look alike, even though every particle follows a deterministic rule.</p>
              <span className="concept-tag">TRY IT · PARTICLE GAS</span>
            </article>
            <article className="concept-card">
              <div className="concept-number">02</div><ConceptGraphic type="ergodic" />
              <h3>Ergodicity</h3><p>Over a long enough journey, one trajectory samples the whole allowed space with the right proportions. Time averages then match space averages.</p>
              <span className="concept-tag">LOOK FOR · EXPLORATION</span>
            </article>
            <article className="concept-card">
              <div className="concept-number">03</div><ConceptGraphic type="chaos" />
              <h3>Chaos</h3><p>Nearby starting points separate rapidly. The system is deterministic, yet small measurement errors eventually grow into very different predictions.</p>
              <span className="concept-tag">TRY IT · TWIN PENDULUMS</span>
            </article>
            <article className="concept-card">
              <div className="concept-number">04</div><ConceptGraphic type="invariant" />
              <h3>Invariants</h3><p>Some quantities refuse to change: energy, momentum, or angular momentum. These conserved clues can confine motion to elegant, predictable patterns.</p>
              <span className="concept-tag">COMPARE · CIRCLE / STADIUM</span>
            </article>
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="about-icon"><BookOpen size={28} strokeWidth={1.4} /></div>
          <div className="about-copy">
            <div className="eyebrow">03 / A NOTE ON LOOKING</div>
            <h2>A movie is not <em>a proof.</em></h2>
            <p>These simulations are laboratories for intuition, not certificates of theorems. A finite run can reveal a pattern, but it cannot prove that a system is ergodic, mixing, or chaotic. Those claims need precise definitions and mathematical arguments.</p>
            <p>That limitation is part of the adventure: observe carefully, form a conjecture, then ask what would convince you.</p>
          </div>
          <div className="about-equation"><span>THE LOGISTIC RULE</span><strong>xₙ₊₁ = r xₙ(1 − xₙ)</strong><small>one line · endless behavior</small></div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#top"><span className="brand-mark"><Orbit size={23} /></span><span>dynamics<br /><strong>playground</strong></span></a>
        <p>Made for the endlessly curious.<br />Built with React, Canvas, and a little chaos.</p>
        <div className="footer-links"><a href="#laboratory">Laboratory</a><a href="#field-notes">Field notes</a><a href={REPOSITORY_URL} target="_blank" rel="noreferrer">Source code <ArrowUpRight size={13} /></a></div>
        <div className="footer-bottom"><span>AN OPEN EXPLORATION OF DYNAMICAL SYSTEMS</span><span><FlaskConical size={13} /> EXPERIMENT, DON’T JUST WATCH</span></div>
      </footer>
    </div>
  );
}
