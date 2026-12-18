/**
 * Snapshots public GitHub data (profile, contributions, repos, languages,
 * and pinned repositories) into src/data/github.json so the build stays
 * offline-safe and deterministic. Re-run with `npm run sync:github`.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const USER = 'itzcaesar';
const OUT = fileURLToPath(new URL('../src/data/github.json', import.meta.url));
const HEADERS = {
  'User-Agent': `${USER}-portfolio-build`,
  Accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

const json = async (url) => {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
  return res.json();
};

/* ---- Pinned repositories (public profile HTML) ------------------------ */
async function pinnedRepos() {
  try {
    const res = await fetch(`https://github.com/${USER}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const list = html.match(/<ol[^>]*js-pinned-items-reorder-list[\s\S]*?<\/ol>/i)?.[0] ?? '';
    const names = [...list.matchAll(/<span class="repo"[^>]*>([^<]+)<\/span>/g)].map((m) =>
      m[1].trim(),
    );
    return [...new Set(names)];
  } catch (error) {
    console.warn(`  pinned repos skipped: ${error.message}`);
    return [];
  }
}

/* ---- Contribution calendar -------------------------------------------- */
async function contributions() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const html = await res.text();

  const total = Number(
    (html.match(/([\d,]+)\s*\n?\s*contributions?\s*\n?\s*in the last year/i)?.[1] ?? '0').replace(
      /,/g,
      '',
    ),
  );

  const tips = new Map();
  for (const match of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const count = /^(\d+)/.exec(match[2].trim());
    tips.set(match[1], count ? Number(count[1]) : 0);
  }

  const days = [];
  for (const match of html.matchAll(/<td[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
    const cell = match[0];
    const date = /data-date="([^"]+)"/.exec(cell)?.[1];
    if (!date) continue;
    const id = /\sid="([^"]+)"/.exec(cell)?.[1] ?? '';
    days.push({
      date,
      level: Number(/data-level="(\d)"/.exec(cell)?.[1] ?? 0),
      count: tips.get(id) ?? 0,
    });
  }

  days.sort((a, b) => a.date.localeCompare(b.date));
  return { total, days, from: days.at(0)?.date ?? null, to: days.at(-1)?.date ?? null };
}

/* ---- Repositories and languages --------------------------------------- */
async function repositories() {
  const all = await json(`https://api.github.com/users/${USER}/repos?per_page=100&sort=updated`);
  const owned = all.filter((repo) => !repo.fork && !repo.archived);

  const bytes = {};
  for (const repo of owned) {
    try {
      const languages = await json(repo.languages_url);
      for (const [name, size] of Object.entries(languages)) {
        bytes[name] = (bytes[name] ?? 0) + size;
      }
    } catch (error) {
      console.warn(`  languages skipped for ${repo.name}: ${error.message}`);
    }
  }

  const totalBytes = Object.values(bytes).reduce((sum, n) => sum + n, 0) || 1;
  const languages = Object.entries(bytes)
    .map(([name, size]) => ({ name, share: Number(((size / totalBytes) * 100).toFixed(1)) }))
    .sort((a, b) => b.share - a.share)
    .filter((language) => language.share >= 0.5)
    .slice(0, 8);

  const list = owned
    .map((repo) => ({
      name: repo.name,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      url: repo.html_url,
      homepage: repo.homepage || null,
      topics: repo.topics ?? [],
      createdAt: repo.created_at.slice(0, 10),
      pushedAt: repo.pushed_at.slice(0, 10),
    }))
    .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));

  return {
    publicRepos: owned.length,
    stars: owned.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    languages,
    repos: list,
    firstRepoYear: owned
      .map((repo) => new Date(repo.created_at).getUTCFullYear())
      .sort((a, b) => a - b)[0],
  };
}

const [profile, calendar, repos, pinned] = await Promise.all([
  json(`https://api.github.com/users/${USER}`),
  contributions(),
  repositories(),
  pinnedRepos(),
]);

const snapshot = {
  user: USER,
  syncedAt: new Date().toISOString().slice(0, 10),
  followers: profile.followers,
  accountCreatedYear: new Date(profile.created_at).getUTCFullYear(),
  pinned,
  ...repos,
  contributions: calendar,
};

await writeFile(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `github.json — ${snapshot.publicRepos} repos, ${pinned.length} pinned (${pinned.join(', ')}), ${calendar.total} contributions`,
);
