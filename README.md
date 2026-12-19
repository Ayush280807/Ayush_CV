# Ayush Shaw · Portfolio & CV

Personal portfolio and digital CV of **Ayush Shaw**, a B.Tech Computer Science and Engineering student at Techno Bengal Institute of Technology (MAKAUT), West Bengal.

**Live site:** https://ayush-shaw-cv.vercel.app
**CV (PDF):** https://ayush-shaw-cv.vercel.app/cv/Ayush_Shaw_CV.pdf

## What's inside

A black-and-green, terminal-style site. Every section is a "command" on one connected circuit rail, and a robot guide called **Bit** walks visitors through it.

| Section | Contents |
|---|---|
| `00 boot` (hero) | `whoami` intro, tags, Download CV, View Projects, LinkedIn, GitHub, quick stats, Bit waving |
| `01 about` | Background, current roles (`ps --roles`) and a summary written as a JavaScript object |
| `02 education` | `git log` timeline: B.Tech CSE (ongoing, semester 3), Class XII (90.25%), Class X (90.4%) |
| `03 skills` | Editor with one file per skill group: languages, AI and apps, Python libraries, hardware, design, professional |
| `04 projects` | Suryantra, PackSmart AI, Veridian Bank, Electronics Repair Service Management System, Smart Autonomous Robotic Car, Guardian Glove |
| `05 wins` | Bits to Bytes 2K26 medal board, `achievements.log`, certifications |
| `06 guitar` | Playable 16-fret acoustic guitar: frets, strumming, chords, capo, "Perfect" auto-play and Jam Mode |
| `07 contact` | Terminal with email, phone, WhatsApp, LinkedIn, GitHub, X and Instagram |
| CV | `/cv/`: printable A4 page with Download PDF and Print buttons |

### Interactive parts

- **Bit, the guide** (`assets/js/guide.js`): greets first-time visitors, runs an 8-stop tour (Back / Next / End, progress dots, section highlight), gives one tip per section, follows the pointer with its eyes and nods along when the guitar plays. Esc closes it; the tour state is kept in `localStorage`.
- **Command palette**: `Ctrl K` (or `/`) jumps to any section or runs an action: download the CV, start the tour, play the guitar, open Jam Mode.
- **Circuit rail and scroll progress** show where you are on the page.
- **Guitar** (`assets/js/guitar.js`): Web Audio plucked-string synthesis, no audio files. Standard tuning E A D G B E, 16 frets, keys `e a d g b`, `Shift+E` and `Space`.

## Tech

Plain HTML, CSS and JavaScript. No frameworks, no build step, no runtime dependencies and no third-party scripts. Fonts are Space Grotesk, Inter and JetBrains Mono from Google Fonts.

- Semantic, accessible markup: skip link, labelled navigation, keyboard-friendly menu, tabs and palette (`<dialog>`), visible focus styles, `prefers-reduced-motion` support (animations, the background network and typing effects switch off)
- SEO: descriptive metadata, canonical URLs, Open Graph and Twitter cards, JSON-LD `Person` data, `robots.txt` and `sitemap.xml`
- Security headers in `vercel.json`: strict Content-Security-Policy (`script-src 'self'`, no inline scripts, `frame-ancestors 'none'`), HSTS, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and CORP
- Dynamic content is written with `textContent` and DOM APIs only; external links use `rel="noopener noreferrer"`

## Project structure

```
.
├── index.html              Portfolio
├── 404.html
├── cv/
│   ├── index.html          CV source (A4 print layout)
│   ├── cv.css, cv.js
│   └── Ayush_Shaw_CV.pdf   Generated from cv/index.html
├── assets/
│   ├── css/style.css       Theme and layout
│   ├── css/guitar.css      Guitar look and controls
│   ├── js/boot.js          Marks the page as JS-enabled before it paints
│   ├── js/main.js          Navigation, rail, reveals, skills tabs, background, command palette
│   ├── js/guitar.js        Playable guitar
│   ├── js/guide.js         Bit, the robot guide
│   └── img/                Open Graph image, icons, project screenshots
├── favicon.svg, site.webmanifest, robots.txt, sitemap.xml
├── vercel.json             Hosting config and security headers
└── tools/
    ├── serve.js            Local server with the same headers (127.0.0.1 only)
    ├── build-assets.sh     Regenerates the CV PDF, OG image and icons
    ├── og.html, icon.html  Sources for generated images
```

`private/` is ignored by git and by Vercel. Original documents stay there and are never published.

## Run locally

Requires Node.js.

```bash
node tools/serve.js 5180
# open http://127.0.0.1:5180/
```

## Regenerate the CV PDF and images

Requires Google Chrome. Edit `cv/index.html` or `tools/og.html`, then:

```bash
bash tools/build-assets.sh
```

The PDF is printed with headless Chrome (`--print-to-pdf`, no header or footer) using a throwaway browser profile.

## Deploy

```bash
npx vercel --prod
```

## Licence

© 2026 Ayush Shaw. All rights reserved. The content, text and images describe the author and are not licensed for reuse.
