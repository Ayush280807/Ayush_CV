# Ayush Shaw · Portfolio & CV

Personal portfolio and digital CV of **Ayush Shaw**, a B.Tech Computer Science and Engineering (AI & ML) student at Techno Bengal Institute of Technology (MAKAUT), West Bengal.

**Live site:** https://ayush-shaw-cv.vercel.app
**CV (PDF):** https://ayush-shaw-cv.vercel.app/cv/Ayush_Shaw_CV.pdf

## What's inside

A blueprint-style site: one glowing trace links every section and fills as you scroll, projects hang off it in a zigzag, the four games share one scoreboard, and the background reacts to the cursor (lines reach toward it, clicks send out a ripple). Guiding it all is **A Y U**, a big-headed cartoon companion who runs around the page and helps visitors find their way.

| Section | Contents |
|---|---|
| Home | Intro, roles, Download CV, social links, quick stats, A Y U on stage |
| About | Bio, quick facts, character traits, roles and communities, goals |
| Education | Timeline: B.Tech CSE (AI & ML) with SGPA bars and YGPA, Class XII (ISC 2025) and Class X (ICSE 2023) with subject highlights |
| Skills | Languages, AI and apps, Python libraries, hardware, design, professional skills |
| Projects | Suryantra, PackSmart AI, Veridian Bank, Electronics Repair Service Management System, Smart Autonomous Robotic Car, Guardian Glove |
| Achievements | Bits to Bytes 2K26 medal board, prizes, ten certificates |
| Interests | Guitar, gaming, reading, graphic design, video editing, drawing, karate, plus the playable guitar |
| Arcade | Bubble Shooter, Snake, Bug Sweeper and Block 2048, with best scores saved on the device |
| Resume | Download, view online or print the CV |
| Contact | Email, phone, WhatsApp, location, LinkedIn, GitHub, Instagram, X, and a message form that opens the visitor's email app |

### Interactive parts

- **A Y U** (`assets/js/ayu.js`, `assets/css/ayu.css`): a hand-drawn SVG character. Eyes and head follow the cursor; it blinks, smiles, raises its brows, waves, points, nods, shrugs, hops and cheers. Visitors can drag it anywhere, double-click an empty spot to call it over, and it walks alongside the card under the mouse. After the hero it runs along the side margins on screens from about 1265px wide. On smaller ones it looks for a free place down both edges, and leans in from the edge when every place would hide text, pictures or controls. With the keyboard, focus it and use the arrow keys. It comments on each section (with pauses so it never chatters), reacts to hovered links and cards, nods along to the guitar and cheers for arcade wins.
- **Ask A Y U** (`Ctrl K`, the header button or a click on the character): a small panel with suggestion chips for About, Education, Skills, Projects, Hobbies, Interests, Talents, Achievements, Arcade, Resume, Guitar, GitHub, LinkedIn, Instagram, Twitter, Contact, Start tour and Help. Replies are written in advance from the page content; it is not an AI model and sends nothing anywhere. Quiet mode turns off unprompted comments.
- **Optional tour**: ten stops with Previous, Next, Skip and Exit. It only starts when the visitor asks.
- **Guitar** (`assets/js/guitar.js`): Web Audio plucked-string synthesis, no audio files. Standard tuning E A D G B E, 16 frets, chords, capo, "Perfect" auto-play and Jam Mode.
- **Arcade** (`assets/js/games.js`): four canvas games with keyboard, mouse and touch controls.

## Tech

Plain HTML, CSS and JavaScript. No frameworks, no build step, no runtime dependencies and no third-party scripts. Fonts are Bricolage Grotesque (headings), Instrument Serif (accents), Geist (body) and Geist Mono (labels) from Google Fonts.

- Semantic, accessible markup: skip link, labelled navigation, keyboard-friendly menu and companion panel, visible focus styles, `prefers-reduced-motion` support (animations, the background network and typing effects switch off)
- SEO: descriptive metadata, canonical URLs, Open Graph and Twitter cards, JSON-LD `Person` data, `robots.txt` and `sitemap.xml`
- Security headers in `vercel.json`: strict Content-Security-Policy (`script-src 'self'`, no inline scripts, `frame-ancestors 'none'`), HSTS, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and CORP
- Dynamic content is written with `textContent` and DOM APIs (the guitar also writes its own fixed labels with `innerHTML`; no visitor input reaches it); external links use `rel="noopener noreferrer"`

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
│   ├── css/style.css       Theme, layout and arcade
│   ├── css/ayu.css         A Y U and its panel
│   ├── css/guitar.css      Guitar look and controls
│   ├── js/boot.js          Marks the page as JS-enabled before it paints
│   ├── js/main.js          Navigation, reveals, counters, background, message form
│   ├── js/ayu.js           A Y U: drawing motion, dialogue, commands and tour
│   ├── js/guitar.js        Playable guitar
│   ├── js/games.js         Arcade games
│   └── img/                Open Graph image, icons, project screenshots
├── favicon.svg, site.webmanifest, robots.txt, sitemap.xml
├── MIGRATION.md            Content checklist against the previous portfolio
├── vercel.json             Hosting config and security headers
└── tools/
    ├── serve.js            Local server with the same headers (127.0.0.1 only)
    ├── check.js            Browser checks for the whole site (headless Chrome)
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

## Test

Requires Node.js 22+ and Google Chrome. With the local server running:

```bash
node tools/check.js                                              # everything
node tools/check.js http://127.0.0.1:5180/ shots arcade,phone    # some parts, with screenshots
node tools/check.js https://ayush-shaw-cv.vercel.app/            # the live site
```

It opens the site at five screen sizes and uses real mouse, touch and keyboard input: layout, A Y U, the tour, all four games, the guitar, the form, links, reduced motion, the CV page and the 404 page.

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
