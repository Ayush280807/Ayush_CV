# Ayush Shaw · Portfolio & CV

Personal portfolio and digital CV of **Ayush Shaw**, a B.Tech Computer Science and Engineering student at Techno Bengal Institute of Technology (MAKAUT), West Bengal.

**Live site:** https://ayush-shaw-cv.vercel.app
**CV (PDF):** https://ayush-shaw-cv.vercel.app/cv/Ayush_Shaw_CV.pdf

## What's inside

| Section | Contents |
|---|---|
| Hero | Introduction, technical interests, Download CV, View Projects, LinkedIn and GitHub |
| About | Background, roles and community work |
| Education | B.Tech CSE (ongoing), Class XII (90.25%), Class X (90.4%), with marksheet actions |
| Skills | Grouped by area: languages, AI and apps, Python libraries, hardware, design, professional |
| Projects | Suryantra, PackSmart AI, Veridian Bank, Electronics Repair Service Management System, Smart Autonomous Robotic Car, Guardian Glove |
| Achievements | Bits to Bytes 2K26 medals, TechFest 1st prize, SIH results, school honours, certifications |
| Contact | Email, phone, LinkedIn, GitHub |
| CV | `/cv/`: printable A4 page with Download PDF and Print buttons |

## Tech

Plain HTML, CSS and JavaScript. No frameworks, no build step, no runtime dependencies and no third-party scripts. Fonts are Fraunces, Inter and JetBrains Mono from Google Fonts.

- Semantic, accessible markup: skip link, labelled navigation, keyboard-friendly mobile menu, visible focus styles, `prefers-reduced-motion` support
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
│   ├── css/style.css
│   ├── js/boot.js, main.js
│   ├── img/                Open Graph image, icons, project screenshots
│   └── docs/               Public, redacted marksheet copies (when added)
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

Requires Google Chrome. Edit `cv/index.html`, then:

```bash
bash tools/build-assets.sh
```

The PDF is printed with headless Chrome (`--print-to-pdf`, no header or footer).

## Updating marksheets

1. Put the original PDFs in `private/` (never committed).
2. Publish only redacted copies (no roll, registration or certificate numbers, date of birth, parents' names or photo) to `assets/docs/`.
3. Set the file paths and verified details in the `MARKSHEETS` object in `assets/js/main.js` and the `EDU` object in `cv/cv.js`.

## Deploy

```bash
npx vercel --prod
```

## Licence

© 2026 Ayush Shaw. All rights reserved. The content, text and images describe the author and are not licensed for reuse.
