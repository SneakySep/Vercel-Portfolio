# J._seph — Portfolio

Static portfolio for Joseph B. Cavaneyro, focused on IT and cybersecurity.

- Live site: <https://vercel-portfolio-pi-three.vercel.app/>
- No build step and no runtime dependencies: plain HTML, CSS and JavaScript.
- No third-party runtime requests: Inter (400/500/600) and JetBrains Mono (400/500) are self-hosted as Latin-subset WOFF2 files in `assets/fonts/`, and the CSP only allows `'self'`.
- The homepage opens with a one-click entrance cover once per browser session. Entering opens the veil with a circular iris from the button (or a plain fade where CSS masks aren't available; reduced-motion skips the transition). Use the footer's **Replay intro** control or open `index.html?intro=1` to see it again.
- Pages: `index.html`, `about.html`, `skills.html`, `certifications.html`, `projects.html`, `learning.html`, `contact.html`, `now.html`, plus `404.html`.
- RSS: `feed.xml` carries the write-ups from `learning.html`; every page advertises it with a discovery `<link>` (the 404 page is the one exception).
- Per-project share pages live in `projects/<id>.html` so link previews work on services that do not run JavaScript. See [Sharing a project](#sharing-a-project).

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
├── *.html                     # Pages, including 404.html and now.html
├── feed.xml                   # RSS 2.0 feed of the learning write-ups
├── projects/                  # Per-project share pages (OG metadata + redirect)
│   └── <project-id>.html
├── assets/
│   ├── css/styles.css         # All shared styling + design tokens
│   ├── data/contributions.json
│   ├── fonts/                 # Self-hosted Inter + JetBrains Mono WOFF2
│   ├── img/                   # Icons, hero sprite, project screenshots
│   │   └── og/                # Social cards: page-level, plus og/projects/
│   └── js/
│       ├── theme-init.js      # Early theme + reveal/intro fallback
│       ├── main.js            # Shared behaviour
│       ├── intro.js           # Homepage entrance cover
│       ├── home.js            # Hero canvas + typing
│       ├── hero-hands-data.js # file:// fallback copy of the hero sprite
│       ├── projects.js        # Screenshot viewer on projects.html
│       ├── certificates.js    # Certificate viewer on certifications.html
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

## Contributing write-ups

The write-ups on `learning.html` are also published as RSS at `feed.xml`. It is hand-maintained rather than generated, so adding a note means updating both places:

1. Add the `<article class="writeup" id="note-…">` to `learning.html`, including a `<time datetime="YYYY-MM-DD">`.
2. Add a matching `<item>` to `feed.xml` whose `<guid>` ends in `#note-…`.

`scripts/check-site.mjs` cross-checks the two: it fails if a write-up has no feed item, if an item points at a missing anchor, or if an item link or date is malformed.

## Sharing a project

Services that build link previews (LinkedIn, Slack, Discord, iMessage) do not run JavaScript and do not follow `#fragment` URLs. Since every project lives as a section on `projects.html`, a shared `projects.html#webalizer` link would always show the generic Projects card.

To fix that, each project has a small share page at `projects/<id>.html`:

- it carries that project's own `og:title`, `og:description`, `og:image` and canonical URL;
- it is `noindex, follow`, because it duplicates content that properly lives on `projects.html`;
- it immediately redirects to `projects.html#<id>` via `<meta http-equiv="refresh">` and `location.replace`, so human visitors still land in the right place.

The cards themselves live in `assets/img/og/projects/<id>.png` (1200×630).

**To share a specific project, use the share page URL**, not the anchored URL:

```text
https://vercel-portfolio-pi-three.vercel.app/projects/webalizer.html
```

When you add a project to `projects.html`, add its share page and card too. `check-site.mjs` verifies every project id has a share page with matching metadata, a resolvable image, `noindex`, and a link back to its section, and it flags card images with no matching project.

## Certificate viewer

`certifications.html` loads `assets/js/certificates.js`, which opens each certificate in a `<dialog>` built from the page's own markup. It reads the surrounding title, issuer and date, so new certificates need no JavaScript changes — just the same `.course-thumb` / `.cred-thumb` structure.

The viewer is progressive enhancement only: every thumbnail remains a real link to the full image, so modifier-clicks and no-JS visitors keep working. Keyboard support covers arrows, Home/End, swipe, Esc, and focus is returned to the trigger on close.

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

It also guards the newer surfaces:

- **RSS** — `feed.xml` parses as RSS 2.0, every write-up on `learning.html` has a feed item, item links are absolute HTTPS, and dates are parseable.
- **Share pages** — each project id has a `projects/<id>.html` with the right `og:image`, canonical, `noindex` and a resolvable card image; orphaned cards are flagged.
- **Feed discovery** — every page (except 404) advertises the feed and the target file exists.

An optional browser smoke test covers the entrance cover (keyboard entry, session skip, replay and bypasses), fonts, CSP, the hero canvas (animated and reduced-motion), the resume modal, command palette, mobile menu resize, heatmap keyboard access, short-landscape layout and the screenshot viewer. Run it locally with Playwright, or trigger the `Quality checks` workflow manually with `browser_smoke` enabled:

```bash
npm install --no-save playwright
npx playwright install chromium
node scripts/smoke-test.mjs
```

## Content and licensing

The code is shared for reference. The personal content, resume, certificate images and screenshots are © Joseph B. Cavaneyro and are not licensed for reuse. The site links optimized WebP copies of the certificates; the original JPG/PNG files remain in `certificates/` for archival.
