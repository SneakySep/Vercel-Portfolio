# J._seph — Portfolio

Static portfolio for Joseph B. Cavaneyro, focused on IT and cybersecurity.

- Live site: <https://vercel-portfolio-pi-three.vercel.app/>
- No build step and no runtime dependencies: plain HTML, CSS and JavaScript.
- Pages: `index.html`, `about.html`, `skills.html`, `certifications.html`, `projects.html`, `learning.html`, `contact.html`, plus `404.html`.

## Local preview

Open the site over HTTP, not `file://`. The GitHub activity card fetches `assets/data/contributions.json`, and browsers block that request on `file://`; the card will show its fallback instead.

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
│   ├── img/                   # Icons, OG image, project screenshots
│   └── js/
│       ├── theme-init.js      # Early theme + reveal fallback
│       ├── main.js            # Shared behaviour
│       ├── home.js            # Hero canvas + typing
│       └── contributions.js   # Activity heatmap renderer
├── certificates/              # Source certificates + optimized WebP copies
├── scripts/
│   ├── fetch-contributions.mjs
│   └── check-site.mjs         # Dependency-free site checks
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

The site is deployed as a static project on Vercel. Security headers and the CSP live in `vercel.json`; the Apache equivalents live in `.htaccess`.

If you move to a custom domain, update the canonical/OG URLs, `sitemap.xml`, `robots.txt`, and the contribution JSON-LD references.

## Quality checks

```bash
node scripts/check-site.mjs
npx --yes html-validate@9.7.0 "*.html"
```

The `Quality checks` workflow runs both on pushes to `main` and on pull requests. `check-site.mjs` verifies internal links and anchors, required metadata and JSON-LD syntax, duplicate IDs, heading structure, button types and `target="_blank"` safety.

## Content and licensing

The code is shared for reference. The personal content, resume, certificate images and screenshots are © Joseph B. Cavaneyro and are not licensed for reuse. The site links optimized WebP copies of the certificates; the original JPG/PNG files remain in `certificates/` for archival.
