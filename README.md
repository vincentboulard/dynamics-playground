# Dynamics Playground

**Order is only half the story.**

Dynamics Playground is an interactive, public-audience atlas of motion, mixing, chaos, and conserved quantities. Five live experiments run entirely in the browser; no account, backend, or WebGL support is required.

![The Dynamics Playground laboratory](docs/screenshot.png)

## Live experiments

- **Particle gas** — adjust the number of particles, open a central divider, and watch two colors mix through deterministic elastic collisions. A local color-balance index provides a visual mixing diagnostic.
- **Billiards** — compare a circular table with a Bunimovich-style stadium. Trails and finite-time grid coverage contrast regular motion with chaotic exploration.
- **Double pendulum** — run two identical pendulums whose initial angles differ by `0.001` radians. Trails and angular separation make sensitive dependence visible; relative energy drift monitors the RK4 integrator.
- **Logistic map** — sweep the growth rate through period doubling, chaos, and periodic windows. The stage combines a time series with a bifurcation diagram and a short-period detector.
- **Lorenz attractor** — adjust the Rayleigh number `ρ` and explore a rotating 3D projection of the classic Lorenz flow. Gold rings mark fixed points, while a twin trajectory nudged by `10⁻⁶` makes sensitive dependence visible.

## Important mathematical caveat

These are finite numerical experiments for building intuition, **not proofs**. An animation can suggest mixing, exploration, or sensitivity, but it cannot establish ergodicity, mixing, or chaos. Those properties require precise definitions and mathematical arguments. The diagnostics are deliberately labeled as visual clues.

## Run locally

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Vite prints the local URL. To create and inspect a production build:

```bash
npm test
npm run test:e2e # first run: npx playwright install chromium
npm run build
npm run preview
```

## Deploy

The repository includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that runs the tests, builds the site, and deploys `dist/` to GitHub Pages on every push to `main`.

In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The site uses a relative Vite base, so it works from a project Pages URL.

## Project structure

```text
src/
  App.tsx                       interface, controls, and explanations
  styles.css                    responsive visual system
  simulations/
    engine.ts                   deterministic models and numerical integrators
    engine.test.ts              physics and diagnostics tests
    SimulationStage.tsx         Canvas rendering and animation loop
e2e/playground.spec.ts           Chromium interaction and responsive tests
.github/workflows/deploy.yml    test, build, and Pages deployment
```

## Controls

- **Play / Pause** freezes or resumes the current experiment.
- **Reset** restores the initial conditions.
- **New initial conditions** changes the deterministic random seed for gases and billiards.
- **Simulation speed** changes animation speed without changing the model's rules.
- All experiments are keyboard accessible and the layout adapts to mobile screens.

## Technology

React 19, TypeScript, Vite, HTML Canvas, Lucide icons, and Vitest. The simulation engine is seeded and deterministic; no simulation data leaves the browser.
