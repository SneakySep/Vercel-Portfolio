# J._seph — Portfolio

Static portfolio for Joseph B. Cavaneyro, focused on IT and cybersecurity.

- Live site: <https://vercel-portfolio-pi-three.vercel.app/>
- No build step and no runtime dependencies: plain HTML, CSS and JavaScript.
- No third-party runtime requests: Inter (400/500/600) and JetBrains Mono (400/500) are self-hosted as Latin-subset WOFF2 files in `assets/fonts/`, and the CSP only allows `'self'`.
- The homepage opens with a one-click entrance cover once per browser session. Entering opens the veil with a circular iris from the button (or a plain fade where CSS masks aren't available; reduced-motion skips the transition). Use the footer's **Replay intro** control or open `index.html?intro=1` to see it again.
- Pages: `index.html`, `about.html`, `skills.html`, `certifications.html`, `projects.html`, `learning.html`, `contact.html`, plus `404.html`.

## Local preview

Open the site over HTTP, not `file://`. The GitHub activity card fetches `assets/data/contributions.json`, and browsers block that request on `file://`; the card will show its fallback instead.

Opening `index.html` directly still renders the hero hands: on `file://` the page loads an embedded data-URL copy of the sprite (`assets/js/hero-hands-data.js`) because browsers taint canvases that read local images. Fonts also fall back to system fonts on `file://` because of local font CORS rules; over HTTP the self-hosted WOFF2 files load normally.

The entrance cover is skipped for hash deep links such as `index.html#previews`, for repeat visits in the same tab (`sessionStorage` key `introSeen`), and when JavaScript is unavailable. Direct links to every other page are never gated.

### XAMPP

1. Put this folder inside `htdocs` (it is already at `E:\Xampp\Files\htdocs\Security Website`).
2. Start Apache from the XAMPP control panel.
3. Visit <http://localhost/Security%20Website/>.

### Any static server

```bash
# Python 3
python -m http.server 8080

# or Node
npx --yes serve . -l 8080
```

Then visit <http://localhost:8080/>.

## Structure

```text
.
├── *.html                     # Pages, including 404.html
├── assets/
│   ├── css/styles.css         # All shared styling
│   ├── data/contributions.json
│   ├── fonts/                 # Self-hosted Inter + JetBrains Mono WOFF2
│   ├── img/                   # Icons, OG image, hero sprite, project screenshots
│   └── js/
│       ├── theme-init.js      # Early theme + reveal/intro fallback
│       ├── main.js            # Shared behaviour
│       ├── intro.js           # Homepage entrance cover
│       ├── home.js            # Hero canvas + typing
│       ├── hero-hands-data.js # file:// fallback copy of the hero sprite
│       ├── projects.js        # Screenshot viewer on projects.html
│       └── contributions.js   # Activity heatmap renderer
├── certificates/              # Source certificates + optimized WebP copies
├── scripts/
│   ├── fetch-contributions.mjs
│   ├── check-site.mjs         # Dependency-free site checks
│   └── smoke-test.mjs         # Optional Playwright browser smoke test
├── .github/workflows/         # Daily activity refresh + quality checks
├── .htaccess                  # Apache headers/CSP
├── vercel.json                # Vercel headers/CSP
├── robots.txt
└── sitemap.xml
```

## Contribution activity

`about.html` renders a custom calendar from `assets/data/contributions.json`. The workflow in `.github/workflows/contributions.yml` refreshes that file daily at 04:17 UTC and commits only when the data changes.

By default the data only includes **public** contributions and the card labels it `public`. To include private contributions:

1. Create a GitHub token that can read the private repositories you want counted (a classic PAT normally needs `repo` and `read:user`; a fine-grained token needs equivalent read access).
2. Add it as the repository secret `GH_CONTRIBUTIONS_TOKEN`.
3. Run the workflow manually, or wait for the next scheduled run.

The card will then label the scope `public and private`. The old 163-contribution screenshot does not match the current public data; do not present a public-only count as if it included private work.

Run the fetch locally with:

```bash
node scripts/fetch-contributions.mjs
```

## Deployment

The site is deployed as a static project on Vercel. Security headers and the CSP live in `vercel.json`; the Apache equivalents live in `.htaccess`. Keep the two in sync — `scripts/check-site.mjs` fails if the headers or CSP drift apart. The CSP only permits same-origin styles, scripts, fonts and frames (`style-src 'self'; font-src 'self'`); add new assets locally instead of re-introducing a third-party host.

If you move to a custom domain, update the canonical/OG URLs, `sitemap.xml`, `robots.txt`, and the contribution JSON-LD references.

## Quality checks

```bash
for file in assets/js/*.js scripts/*.mjs; do node --check "$file"; done
node scripts/check-site.mjs
npx --yes html-validate@9.7.0 "*.html"
```

The `Quality checks` workflow runs the JavaScript syntax check, HTML validation and `check-site.mjs` on pushes to `main` and on pull requests. `check-site.mjs` verifies internal links and anchors, required metadata and JSON-LD syntax, duplicate IDs, heading structure, button types, `target="_blank"` safety, local CSS/font assets and that `vercel.json` and `.htaccess` carry identical security headers and a self-only CSP.

An optional browser smoke test covers the entrance cover (keyboard entry, session skip, replay and bypasses), fonts, CSP, the hero canvas (animated and reduced-motion), the resume modal, command palette, mobile menu resize, heatmap keyboard access, short-landscape layout and the screenshot viewer. Run it locally with Playwright, or trigger the `Quality checks` workflow manually with `browser_smoke` enabled:

```bash
npm install --no-save playwright
npx playwright install chromium
node scripts/smoke-test.mjs
```

## Content and licensing

The code is shared for reference. The personal content, resume, certificate images and screenshots are © Joseph B. Cavaneyro and are not licensed for reuse. The site links optimized WebP copies of the certificates; the original JPG/PNG files remain in `certificates/` for archival.
