#!/usr/bin/env node
/**
 * Dependency-free checks for the static portfolio.
 *
 * Run with: node scripts/check-site.mjs
 * Exits non-zero when a broken link, missing asset or metadata regression is found.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pages = readdirSync(ROOT).filter((file) => file.endsWith(".html")).sort();
const errors = [];
const warnings = [];

function error(file, message) {
  errors.push(`${file}: ${message}`);
}

function warning(file, message) {
  warnings.push(`${file}: ${message}`);
}

function decode(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

/** Check a local path segment by segment so case mismatches fail on Windows too. */
function fileExistsExact(absolutePath) {
  const rel = relative(ROOT, absolutePath);
  if (!rel || rel.startsWith("..") || rel.includes(`..${sep}`)) return false;
  let current = ROOT;
  for (const segment of rel.split(sep)) {
    if (!segment) continue;
    if (!existsSync(current)) return false;
    if (!statSync(current).isDirectory()) return false;
    if (!readdirSync(current).includes(segment)) return false;
    current = join(current, segment);
  }
  return existsSync(current) && statSync(current).isFile();
}

function stripQuery(value) {
  return value.split("?")[0].split("#")[0];
}

function resolveLocal(page, value) {
  const clean = decode(value).replace(/\\/g, "/");
  if (
    !clean ||
    clean.startsWith("#") ||
    clean.startsWith("/") ||
    clean.startsWith("//") ||
    /^(https?:|mailto:|tel:|data:|javascript:|blob:)/i.test(clean)
  ) {
    return null;
  }
  return resolve(ROOT, dirname(page), stripQuery(clean));
}

const idCache = new Map();
function idsFor(absolutePath) {
  if (!idCache.has(absolutePath)) {
    const html = readFileSync(absolutePath, "utf8");
    idCache.set(absolutePath, new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])));
  }
  return idCache.get(absolutePath);
}

function checkLink(page, href) {
  if (!href || href === "#" || href.startsWith("//")) return;
  if (/^javascript:/i.test(href)) {
    error(page, `javascript: URL is not allowed: ${href}`);
    return;
  }
  if (/^(https?:|mailto:|tel:|data:|blob:)/i.test(href)) return;

  const [targetPart, fragment] = href.split("#");
  const local = resolveLocal(page, targetPart || page);
  if (!local) {
    if (targetPart) warning(page, `could not resolve local link: ${href}`);
    return;
  }
  if (!fileExistsExact(local)) {
    error(page, `missing local file: ${href}`);
    return;
  }
  if (fragment && local.endsWith(".html") && !idsFor(local).has(decodeURIComponent(fragment))) {
    error(page, `missing anchor #${fragment} in ${relative(ROOT, local)}`);
  }
}

function checkLocalAsset(page, value, label) {
  if (!value || /^(https?:|data:|blob:)/i.test(value)) return;
  const local = resolveLocal(page, value);
  if (!local) {
    if (value && !value.startsWith("#")) warning(page, `could not resolve ${label}: ${value}`);
    return;
  }
  if (!fileExistsExact(local)) error(page, `missing ${label}: ${value}`);
}

const sitemap = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decode(match[1]));
const sitemapPaths = new Set(
  sitemapUrls.map((url) => {
    try {
      const pathname = decodeURIComponent(new URL(url).pathname);
      return pathname === "/" ? "index.html" : pathname.replace(/^\//, "");
    } catch {
      return null;
    }
  })
);

for (const page of pages) {
  const html = readFileSync(join(ROOT, page), "utf8");
  const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? html;

  /* ---------- self-hosted fonts only ---------- */
  if (/fonts\.(googleapis|gstatic)\.com/i.test(html)) {
    error(page, "third-party font request found; fonts must be self-hosted");
  }

  /* ---------- links and assets ---------- */
  for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
    checkLink(page, match[1]);
  }
  for (const match of html.matchAll(/<link\b[^>]*\bhref="([^"]*)"/g)) {
    checkLocalAsset(page, match[1], "stylesheet/icon");
  }
  for (const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/g)) {
    checkLocalAsset(page, match[1], "script");
  }
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = match[0];
    const src = tag.match(/\bsrc="([^"]*)"/)?.[1];
    if (src) checkLocalAsset(page, src, "image");
    if (!/\balt="[^"]*"/.test(tag)) error(page, `image is missing an alt attribute: ${src ?? "(no src)"}`);
    if (!/\bwidth="\d+"/.test(tag) || !/\bheight="\d+"/.test(tag)) {
      warning(page, `image is missing width/height: ${src ?? "(no src)"}`);
    }
  }
  for (const match of html.matchAll(/<iframe\b[^>]*>/g)) {
    const tag = match[0];
    const src = tag.match(/\b(?:src|data-src)="([^"]*)"/)?.[1];
    if (src) checkLocalAsset(page, src, "iframe source");
  }

  /* ---------- duplicate IDs ---------- */
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) error(page, `duplicate id: ${id}`);
    seen.add(id);
  }

  /* ---------- head metadata ---------- */
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim();
  const description = html.match(/<meta[^>]*\bname="description"[^>]*\bcontent="([^"]*)"/)?.[1]?.trim();
  const canonical = html.match(/<link[^>]*\brel="canonical"[^>]*\bhref="([^"]*)"/)?.[1]?.trim();
  const lang = html.match(/<html[^>]*\blang="([^"]+)"/)?.[1]?.trim();
  const noindex = /<meta[^>]*\bname="robots"[^>]*\bcontent="[^"]*noindex/i.test(html);
  const og = (property) =>
    html.match(new RegExp(`<meta[^>]*\\bproperty="${property}"[^>]*\\bcontent="([^"]*)"`))?.[1]?.trim();

  if (!lang) error(page, "missing <html lang>");
  if (!title) error(page, "missing or empty <title>");
  if (!description) error(page, "missing or empty meta description");
  if (page !== "404.html" && !canonical) error(page, "missing canonical URL");
  if (page === "404.html" && !noindex) error(page, "404 page should be noindex");
  for (const property of ["og:title", "og:description", "og:url", "og:image"]) {
    if (!og(property)) error(page, `missing ${property}`);
  }
  if (canonical) {
    try {
      const url = new URL(canonical);
      const expected = page === "index.html" ? "/" : `/${page}`;
      if (url.protocol !== "https:") error(page, "canonical URL should use HTTPS");
      if (decodeURIComponent(url.pathname) !== expected) {
        warning(page, `canonical path ${url.pathname} does not match ${expected}`);
      }
    } catch {
      error(page, `invalid canonical URL: ${canonical}`);
    }
  }
  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(match[1]);
    } catch (err) {
      error(page, `invalid JSON-LD: ${err.message}`);
    }
  }

  /* ---------- headings and buttons ---------- */
  const headings = [...main.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  if (headings.filter((level) => level === 1).length !== 1) {
    error(page, "main content should contain exactly one h1");
  }
  for (let index = 1; index < headings.length; index += 1) {
    if (headings[index] - headings[index - 1] > 1) {
      error(page, `heading level jumps from h${headings[index - 1]} to h${headings[index]}`);
    }
  }
  for (const match of html.matchAll(/<button\b[^>]*>/g)) {
    if (!/\btype="[^"]+"/.test(match[0])) error(page, "button is missing an explicit type attribute");
  }
  for (const match of html.matchAll(/<a\b[^>]*\btarget="_blank"[^>]*>/g)) {
    if (!/\brel="[^"]*\bnoopener\b/.test(match[0])) {
      error(page, "target=_blank link is missing rel=noopener");
    }
  }

  /* ---------- sitemap coverage ---------- */
  if (page !== "404.html" && !sitemapPaths.has(page)) {
    error(page, "page is missing from sitemap.xml");
  }
}

for (const pathname of sitemapPaths) {
  if (pathname && !existsSync(join(ROOT, pathname))) {
    error("sitemap.xml", `entry points to a missing file: ${pathname}`);
  }
}

/* ---------- security headers: vercel.json and .htaccess must agree ---------- */
const vercel = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const vercelHeaders = {};
for (const rule of vercel.headers ?? []) {
  for (const header of rule.headers ?? []) {
    vercelHeaders[header.key.toLowerCase()] = header.value;
  }
}
const apacheHeaders = {};
for (const match of readFileSync(join(ROOT, ".htaccess"), "utf8").matchAll(
  /^\s*Header\s+always\s+set\s+([A-Za-z-]+)\s+"([^"]*)"/gim
)) {
  apacheHeaders[match[1].toLowerCase()] = match[2];
}
for (const key of new Set([...Object.keys(vercelHeaders), ...Object.keys(apacheHeaders)])) {
  if (!(key in vercelHeaders)) error(".htaccess", `header ${key} is missing from vercel.json`);
  else if (!(key in apacheHeaders)) error(".htaccess", `header ${key} is missing from .htaccess`);
  else if (vercelHeaders[key] !== apacheHeaders[key]) {
    error(".htaccess", `header ${key} does not match vercel.json`);
  }
}
const csp = vercelHeaders["content-security-policy"] ?? "";
if (!/(^|;\s*)font-src 'self'(;|$)/.test(csp)) {
  error("vercel.json", "CSP font-src should be 'self' only");
}
if (/fonts\.(googleapis|gstatic)\.com/i.test(csp)) {
  error("vercel.json", "CSP still allows third-party font hosts");
}

/* ---------- local assets referenced from CSS ---------- */
for (const cssFile of ["assets/css/styles.css"]) {
  const css = readFileSync(join(ROOT, cssFile), "utf8");
  for (const match of css.matchAll(/url\((["']?)([^"')]+)\1\)/g)) {
    const value = match[2].trim();
    if (!value || /^(data:|blob:|#)/i.test(value)) continue;
    if (/^https?:/i.test(value)) {
      error(cssFile, `third-party asset in CSS: ${value}`);
      continue;
    }
    const local = resolve(ROOT, dirname(cssFile), stripQuery(value));
    if (!fileExistsExact(local)) error(cssFile, `missing CSS asset: ${value}`);
  }
}

if (warnings.length) {
  console.warn(`\n${warnings.length} warning(s):`);
  for (const message of warnings) console.warn(`  ! ${message}`);
}

if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  for (const message of errors) console.error(`  x ${message}`);
  process.exit(1);
}

console.log(`Checked ${pages.length} HTML files. No errors.`);
