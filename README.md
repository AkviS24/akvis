# ak-coding.de – Portfolio

An Angular portfolio website presenting my profile, skills, projects, references and contact details. The interface supports German and English and includes the portfolio authentication dialog used for protected live-demo access.

## Technology

- Angular 22
- TypeScript
- SCSS
- RxJS
- npm 11.6.2 (pinned in `package.json`)
- Roboto Mono, bundled locally through `@fontsource/roboto-mono`

## Requirements

- Node.js 22 (the CI workflow uses Node.js 22)
- npm 11.6.2

Check the installed versions:

```bash
node --version
npm --version
```

## Local development

Install the exact dependency versions from the lockfile:

```bash
npm ci
```

Start the Angular development server:

```bash
npm start
```

The development server opens at `http://localhost:4200/`. The Angular CLI proxy in `proxy.conf.json` forwards `/api/**` and `/permission-api/**` to the configured T-95 host. This proxy is intended for the developer's local environment; adjust it only when the development backend address or TLS setup changes.

Alternatively:

```bash
npx ng serve
```

## Build and tests

Create the production build:

```bash
npm run build
```

The repository currently has no configured Angular test target and no end-to-end test framework. The `test` npm script is therefore not yet usable; the automated GitHub Actions check currently verifies dependency installation and the production build.

The repository's GitHub Actions workflow installs dependencies with `npm ci` and runs the production build for pushes to `main`, `feature/**` and `deploy/**`, and pull requests targeting `main`.

## Application routes

| Route | Purpose |
|---|---|
| `/` | Portfolio homepage |
| `/legal-notice` | Legal notice |
| `/privacy-policy` | Privacy policy |
| `/activate/:uid/:token` | Account activation from the email link (confirmation in the shared authentication dialog) |
| `/password-reset/:uid/:token` | Password-reset confirmation in the shared authentication dialog |

The language preference is stored in browser local storage under `portfolio-lang`.

## Project structure

```text
src/
  app/
    layout/                 Header and footer
    shared/
      components/           Hero, Arduino Robotics Lab, skills, projects, contact and dialogs
      pages/                Main page, legal notice, privacy policy and password reset
      services/             Authentication, demo launch, dialogs and translations
  index.html                Browser title and favicon reference
  public/
    arduino-playgrounds/     Static simulator page, styles and simulation logic
  styles.scss              Global styles
public/
  favicon.svg               Custom portfolio favicon
  img/                      Portfolio images, icons and branded background
docs/
  demo-launch-integration.md
```

## Visual design

The site-wide background uses the dark green grid artwork from
`AkviS24/AkviS24/assets/Dokumentenvorlage mit eigenem Farbdesign.png`,
stored locally as `public/img/portfolio-background.png`. A subtle dark
overlay preserves contrast and keeps text readable. The header banner is
integrated into the navigation area; the separate `<AK>` wordmark has been
removed because the banner already contains the AK CODING name.

## Arduino Robotics Lab

The homepage embeds the Arduino Breadboard Simulator from the separate
[SimulierterArduinoSchaltungstester](https://github.com/AkviS24/SimulierterArduinoSchaltungstester)
project. Its static page is copied into `public/arduino-playgrounds/` so it is
served with the Angular build.

The simulator runs inside an iframe with the `sandbox="allow-scripts"`
attribute and without `allow-same-origin`. Its own Content Security Policy
blocks network connections, does not enable `unsafe-eval`, and limits script
and style loading to the portfolio origin (plus the local Angular development
origin). Sketches are parsed by a small allow-listed Arduino-like interpreter;
the entered text is never evaluated as JavaScript and cannot call arbitrary
browser APIs. Only the implemented language features and simulator APIs are
available. This keeps sketch execution away from the portfolio DOM, browser
session and backend. The fullscreen control applies to the outer simulator
shell; it does not grant the iframe additional browser permissions. The
simulator remains an educational prototype with simplified electrical models;
it is not a full Arduino compiler or circuit solver.

## Authentication and live demos

The frontend communicates with the T95 backend through same-origin API paths:

- `/api/auth/` for CSRF, registration, login, logout, refresh, session status and demo assertions.
- `/permission-api/api/demo/` for the separate Permission Handler.

The frontend does not contain private signing keys. The backend issues short-lived assertions; the Permission Handler validates them and enforces the user's active project grant. On the T-95, the native Permission Handler is installed behind `/permission-api/`; the separate Host Agent controls the allowlisted demo lifecycle. The KanMind live-demo routes `/kanmind/` and `/kanmind-demo-api/` are configured through the central Nginx reverse proxy. The current T-95 Administrator Handbook records the deployed state and its remaining verification items. A working frontend alone does not make a demo endpoint safe to expose.

See [the demo launch integration notes](docs/demo-launch-integration.md) and the backend's [Ed25519 handoff documentation](https://github.com/AkviS24/T95-Backend/blob/main/docs/ed25519-demo-handoff.md).

## Deployment

The repository does not currently define an independent production deployment command or Docker image. The intended hosting target is the T-95 host behind its central Nginx reverse proxy. Production deployment must follow the deployment branch and the current T-95 Administrator Handbook; do not expose project containers directly.

## Accessibility

Templates use semantic landmarks, meaningful image alternatives, accessible names for interactive controls and dialog/status semantics where needed. Accessibility should be checked manually with keyboard navigation and a screen reader in addition to the automated build.

## Collaboration rules

The shared technical working agreement is maintained in [AkviS24/co-rules](https://github.com/AkviS24/co-rules/blob/main/ZUSAMMENARBEITSREGELN.md). Read it before making technical changes.

## License

Personal portfolio project. No open-source license is currently declared.
