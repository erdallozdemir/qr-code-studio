# QR Code Studio

**[Live Demo](https://qr-code-studio-erdallozdemir.vercel.app/)**

QR Code Studio is a free, privacy-focused editor for creating and exporting static QR codes in your browser.

## Features

- Create codes for websites, text, Wi-Fi networks, email, phone calls, SMS, WhatsApp chats, and vCards.
- Preview changes to colors, shapes, margins, error correction, and optional logos as you edit.
- Export PNG, SVG, or JPEG at a chosen resolution, or copy a PNG on supported browsers.
- Work in English or Turkish with a responsive interface and light and dark themes.

## Screenshots

### Light theme

![QR Code Studio in the light theme](docs/screenshots/light.png)

### Dark theme

![QR Code Studio in the dark theme](docs/screenshots/dark.png)

## Technologies

Next.js App Router, React, TypeScript, Tailwind CSS, qr-code-styling, and Lucide React. Plus Jakarta Sans is bundled locally through Fontsource. Playwright runs browser tests and jsQR independently decodes exported images.

## Installation

Use Node.js 22.18 or later from the Node 22 line, or Node.js 24 or later, with npm.

```sh
git clone https://github.com/erdallozdemir/qr-code-studio.git
cd qr-code-studio
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Usage

Choose a content type and enter the information you want to share. Customize the QR code while checking the preview, then select a format and resolution to export it. Try scanning the final image at its intended size, especially if you use a logo or a narrow margin.

## Tests and production build

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

Playwright starts its own local development server on port 3100. To use an installed Microsoft Edge instead of downloading Chromium, set `QR_STUDIO_BROWSER_CHANNEL` to `msedge` before running the browser tests.

The production build writes HTML, CSS, and JavaScript to `out/`. Serve that directory with a static web server at the site root.

## Privacy

The app processes content and logos in your browser. It stores the theme and language preferences locally, and clears entered content and logos when you reload. Anyone who receives a QR image can read its contents, including Wi-Fi credentials. Browser extensions and system keyboards are outside the app's control.

The Next.js development and build tools have their own optional telemetry. Set `NEXT_TELEMETRY_DISABLED=1` in your environment to disable it for those commands.

## Known limitations

- Supported Wi-Fi types are WPA/WPA2 Personal, WEP, and open networks. Enterprise login and WPA3-only networks are outside the current Wi-Fi form.
- Logo uploads support PNG, JPEG, and WebP up to 2 MB and 4096 pixels per side. Logos are resized locally to at most 512 pixels per side before being embedded.
- Clipboard image support depends on the browser, permissions, and a secure context such as HTTPS or localhost.
- QR capacity depends on UTF-8 content length and the error correction level. Unicode and actions such as Wi-Fi connection or vCard import depend on the scanner.

## Payload references

- [ZXing Barcode Contents](https://github.com/zxing/zxing/wiki/Barcode-Contents) for Wi-Fi QR conventions.
- [RFC 6068](https://www.rfc-editor.org/info/rfc6068/), [RFC 5724](https://www.rfc-editor.org/info/rfc5724/), and [RFC 6350](https://www.rfc-editor.org/info/rfc6350/) for email, SMS, and vCard.
- [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934/) for `wa.me` links.

## License

[MIT](LICENSE)

[License and copyright notices for the bundled site](public/third-party-licenses.txt) are included in the static export.
