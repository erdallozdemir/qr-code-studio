# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-07

First stable release. See the [release notes](docs/releases/v1.0.0.md).

### Added

- GitHub Actions CI on Node.js 22.18 and 24: lint, typecheck, unit tests, production build, and Playwright browser tests.
- Security headers for the Vercel deployment: Content Security Policy, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, Permissions-Policy, COOP, and CORP.
- A post-build step that adds a hash-based CSP for inline scripts and style attributes to every exported page.
- Open Graph and X (Twitter) card metadata, a canonical URL, a 1200×630 social image, an Apple touch icon, `robots.txt`, and `sitemap.xml`.
- `npm start` to serve the static export locally with the production headers.
- Tests for security headers, CSP generation and violations, blocked framing, metadata, and axe-core WCAG 2.2 A/AA checks in both languages, both themes, and mobile and desktop layouts.
- This changelog.

### Changed

- Browser tests now run against the production export with its headers instead of the development server.
- `vercel.json` now deploys the static `out/` directory produced by `npm run build`.
- README rewritten with a technology overview, script reference, CI badge, and security summary.

### Fixed

- The WhatsApp content type label no longer wraps at 375 px where text renders slightly wider, such as Chromium on Linux.

## [0.1.0] - 2026-12-02

### Added

- QR codes for websites, text, Wi-Fi, email, phone, SMS, WhatsApp, and vCards, with validation for each type.
- Colors, dot and corner shapes, margins, error correction, size, and an optional center logo with a live preview.
- PNG, SVG, and JPEG export at several resolutions and PNG copy to the clipboard.
- Scan warnings for low contrast, narrow margins, risky logos, and circular finder patterns.
- English and Turkish interface, light and dark themes, and a responsive layout.
- Logo checks for file signature, size, and dimensions; Wi-Fi escaping; and byte-based vCard line folding.
- Unit tests and Playwright tests that decode exported QR codes with jsQR.

[Unreleased]: https://github.com/erdallozdemir/qr-code-studio/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/erdallozdemir/qr-code-studio/compare/fff1948...v1.0.0
[0.1.0]: https://github.com/erdallozdemir/qr-code-studio/commits/fff1948
