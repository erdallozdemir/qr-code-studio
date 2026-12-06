# QR Code Studio

[![CI](https://github.com/erdallozdemir/qr-code-studio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/erdallozdemir/qr-code-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Live Demo](https://qr-code-studio-erdallozdemir.vercel.app/)**

Create, customize, and export QR codes directly in your browser. There is no account, no server-side processing, and no tracking: content and logos never leave the page.

## Features

- Create QR codes for websites, text, Wi-Fi, email, phone, SMS, WhatsApp, and vCards.
- Preview colors, shapes, margins, error correction, and optional logos as you edit.
- Get warnings for low contrast, narrow margins, risky logo sizes, and circular finder patterns.
- Export PNG, SVG, and JPEG or copy a PNG to your clipboard.
- Use the responsive editor in English or Turkish, with light and dark themes.

## Screenshots

### Light theme

![QR Code Studio in the light theme](docs/screenshots/light.png)

### Dark theme

![QR Code Studio in the dark theme](docs/screenshots/dark.png)

## Technologies

| Area | Stack |
| --- | --- |
| Framework | Next.js 16 (App Router, static export), React 19, TypeScript |
| Styling | Tailwind CSS 4, Inter (bundled with Fontsource), Lucide React |
| QR rendering | qr-code-styling |
| Testing | Node.js test runner, Playwright, axe-core, jsQR |
| Hosting | Vercel (static `out/` directory with security headers) |

## Getting started

Requires Node.js 22.18 or later from the Node 22 line, or Node.js 24 or later, with npm.

```sh
git clone https://github.com/erdallozdemir/qr-code-studio.git
cd qr-code-studio
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Generate route types and run TypeScript |
| `npm test` | Run unit tests |
| `npm run build` | Build the static export into `out/` and add its Content Security Policy |
| `npm start` | Serve `out/` locally with the production headers |
| `npm run test:browser` | Build, serve, and run the Playwright tests (run `npx playwright install chromium` once) |

Every push to `main` and every pull request runs lint, typecheck, unit tests, the production build, and the browser tests on Node.js 22.18 and 24. See the [development guide](docs/DEVELOPMENT.md) for test details, browser limits, and deployment notes.

## Privacy and security

- QR content and logos are processed in your browser. Only theme and language preferences are saved locally.
- Browser tests check that private inputs cause no network requests and that temporary object URLs are released.
- Logo uploads are checked by signature, size (2 MB), and dimensions (4096 px) before they are decoded, then re-encoded as PNG.
- The site ships a strict Content Security Policy with SHA-256 hashes for inline code, plus HSTS, clickjacking protection, `nosniff`, `no-referrer`, a restrictive Permissions-Policy, and same-origin COOP/CORP. See [Security headers](docs/DEVELOPMENT.md#security-headers).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Notices for bundled third-party code are in [third-party-licenses.txt](public/third-party-licenses.txt).
