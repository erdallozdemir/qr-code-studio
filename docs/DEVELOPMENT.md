# Development

## Local setup

Use Node.js 22.18 or later from the Node 22 line, or Node.js 24 or later, with npm.

```sh
git clone https://github.com/erdallozdemir/qr-code-studio.git
cd qr-code-studio
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Tests

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
```

Playwright starts a local development server on port 3100. To use an existing Microsoft Edge installation, set `QR_STUDIO_BROWSER_CHANNEL` to `msedge` before running the browser tests. The tests use jsQR to decode exported images independently.

## Production build

```sh
npm run build
```

Serve the generated `out/` directory at the site root. The app uses the Next.js App Router with static export. Plus Jakarta Sans is bundled locally through Fontsource.

The Next.js development and build tools have optional telemetry. Set `NEXT_TELEMETRY_DISABLED=1` in your environment to disable it for those commands.

## Browser behavior and limits

- Reloading clears entered content and logos. Browser extensions and system keyboards are outside the app’s control. Anyone who receives an exported QR image can read its contents, including Wi-Fi credentials.
- The Wi-Fi form supports WPA/WPA2 Personal, WEP, and open networks.
- Logo uploads support PNG, JPEG, and WebP up to 2 MB and 4096 pixels per side. The browser resizes logos to at most 512 pixels per side before embedding them.
- Copying a PNG requires browser support, clipboard permission, and a secure context such as HTTPS or localhost.
- QR capacity depends on UTF-8 content length and the error correction level. Support for Unicode, Wi-Fi connection, and vCard import varies by scanner. Test a styled code at its intended size, especially if it uses a logo or a narrow margin.

## Payload references

- [ZXing Barcode Contents](https://github.com/zxing/zxing/wiki/Barcode-Contents) for Wi-Fi QR conventions.
- [RFC 6068](https://www.rfc-editor.org/info/rfc6068/), [RFC 5724](https://www.rfc-editor.org/info/rfc5724/), and [RFC 6350](https://www.rfc-editor.org/info/rfc6350/) for email, SMS, and vCard.
- [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934/) for `wa.me` links.

## License notices

[License and copyright notices for the bundled site](../public/third-party-licenses.txt) are included in the static export.
