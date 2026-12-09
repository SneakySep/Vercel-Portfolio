#!/usr/bin/env node
/**
 * Refreshes assets/data/contributions.json for the portfolio activity card.
 *
 * Preferred source: GitHub GraphQL via a personal token in GH_CONTRIBUTIONS_TOKEN.
 * That is the only way to include private contributions, matching the count on
 * the profile when "Include private contributions on my profile" is enabled.
 *
 * Fallback: the public github-contributions-api.jogruber.de endpoint, which
 * only sees public contributions. The JSON is marked with scope "public" and
 * the page labels it accordingly.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USERNAME = "SneakySep";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "assets/data/contributions.json");
const TOKEN = (process.env.GH_CONTRIBUTIONS_TOKEN || "").trim();
const PUBLIC_API = `https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`;
const GRAPHQL_API = "https://api.github.com/graphql";
const USER_AGENT = "SneakySep-portfolio/1.0";

const GRAPHQL_QUERY = `
  query ContributionCalendar {
    viewer {
      login
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

function isDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normaliseDays(input) {
  const byDate = new Map();
  for (const item of input) {
    const date = item && (item.d || item.date);
    const count = Number(item && (item.c ?? item.count));
    if (!isDateKey(date) || !Number.isFinite(count)) continue;
    byDate.set(date, { d: date, c: Math.max(0, Math.round(count)) });
  }
  return [...byDate.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(25_000)
  });
  if (!response.ok) {
    throw new Error(`${url} responded with HTTP ${response.status}`);
  }
  return response.json();
}

async function fetchPublic() {
  const payload = await request(PUBLIC_API);
  if (!payload || !Array.isArray(payload.contributions)) {
    throw new Error("The public contributions API returned an unexpected payload.");
  }
  const days = normaliseDays(payload.contributions);
  if (!days.length) throw new Error("The public contributions API returned no days.");
  return {
    source: "public-api",
    scope: "public",
    days
  };
}

async function fetchAuthenticated() {
  if (!TOKEN) return null;

  const payload = await request(GRAPHQL_API, {
    method: "POST",
    headers: {
      Authorization: `bearer ${TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query: GRAPHQL_QUERY })
  });

  if (Array.isArray(payload.errors) && payload.errors.length) {
    throw new Error(payload.errors.map((error) => error.message).join("; "));
  }

  const viewer = payload.data && payload.data.viewer;
  if (!viewer || !viewer.login) throw new Error("GitHub GraphQL returned no viewer.");
  if (viewer.login.toLowerCase() !== USERNAME.toLowerCase()) {
    throw new Error(`The token belongs to ${viewer.login}, not ${USERNAME}.`);
  }

  const calendar =
    viewer.contributionsCollection &&
    viewer.contributionsCollection.contributionCalendar;
  if (!calendar || !Array.isArray(calendar.weeks)) {
    throw new Error("GitHub GraphQL returned no contribution calendar.");
  }

  const raw = [];
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays || []) {
      raw.push({ d: day.date, c: day.contributionCount });
    }
  }

  const days = normaliseDays(raw);
  if (!days.length) throw new Error("GitHub GraphQL returned an empty calendar.");

  return {
    source: "github-graphql",
    scope: "all",
    days
  };
}

function buildRecord({ source, scope, days }) {
  return {
    username: USERNAME,
    source,
    scope,
    total: days.reduce((sum, day) => sum + day.c, 0),
    days
  };
}

function sameActivity(previous, next) {
  if (!previous) return false;
  if (previous.scope !== next.scope) return false;
  if (previous.total !== next.total) return false;
  if (!Array.isArray(previous.days) || previous.days.length !== next.days.length) {
    return false;
  }
  return previous.days.every((day, index) => {
    const other = next.days[index];
    return other && day.d === other.d && day.c === other.c;
  });
}

async function readPrevious() {
  try {
    return JSON.parse(await readFile(OUT, "utf8"));
  } catch {
    return null;
  }
}

async function main() {
  let data = null;

  if (TOKEN) {
    try {
      data = await fetchAuthenticated();
      console.log("Using authenticated GitHub GraphQL data (includes private contributions).");
    } catch (error) {
      console.warn(`Authenticated fetch failed: ${error.message}`);
      console.warn("Falling back to public contribution data.");
    }
  } else {
    console.log("GH_CONTRIBUTIONS_TOKEN is not set; using public contribution data.");
  }

  if (!data) data = await fetchPublic();

  const next = buildRecord(data);
  const previous = await readPrevious();

  if (sameActivity(previous, next)) {
    console.log(
      `No contribution changes for ${USERNAME} (${next.total} contributions); leaving JSON untouched.`
    );
    return;
  }

  next.updated = new Date().toISOString();
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `Wrote ${next.days.length} days for ${USERNAME}: ${next.total} ${next.scope} contributions.`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
