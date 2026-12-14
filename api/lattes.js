// Shared board for the latte art game on the About page.
//
//   GET  /api/lattes?view=top|recent  -> { entries: [...] }
//   POST /api/lattes  { name, score, parts, image }  -> { entry, rank }
//
// Entries live in Upstash Redis, reached over its REST API with plain fetch (no package).
// Add the free Upstash Redis integration from the Vercel Marketplace and it sets
// KV_REST_API_URL and KV_REST_API_TOKEN for this project. UPSTASH_REDIS_REST_URL and
// UPSTASH_REDIS_REST_TOKEN also work if you make the database on upstash.com yourself.
// Without them the board answers 503 and the game hides the save form.

const URL_ENV = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_ENV = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const TOP = 'latte:top'; // sorted set: id -> score
const RECENT = 'latte:recent'; // list of ids, newest first
const entryKey = (id) => `latte:entry:${id}`;

const KEEP = 60; // entries kept on each board; anything on neither board is deleted
const SHOW = 24; // entries sent to the page
const SAVES_PER_HOUR = 12; // per IP

const MAX_NAME = 24;
const MAX_IMAGE = 80_000; // characters of data URL (about 60 KB of image)
const IMAGE_RE = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/;
const PARTS = ['grind', 'tamp', 'pull', 'steam', 'art'];

// Runs Redis commands in one round trip. Each command is an array, e.g. ['GET', 'k'].
export async function redis(commands, { url = URL_ENV, token = TOKEN_ENV, fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  const out = await res.json();
  return out.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

// Keeps names readable: no control characters, single spaces, at most MAX_NAME characters.
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME).join('');
}

const pct = (v) => Number.isFinite(v) && v >= 0 && v <= 100;

// Returns a clean entry, or a string that says what is wrong.
export function validate(body) {
  if (!body || typeof body !== 'object') return 'Send a JSON body.';
  const name = cleanName(body.name);
  if (!name) return 'Add a name.';
  const score = Math.round(Number(body.score));
  if (!pct(score)) return 'Score must be 0 to 100.';
  const parts = {};
  for (const k of PARTS) {
    const v = Math.round(Number(body.parts?.[k]));
    if (!pct(v)) return `Part ${k} must be 0 to 100.`;
    parts[k] = v;
  }
  const image = body.image;
  if (typeof image !== 'string' || image.length > MAX_IMAGE || !IMAGE_RE.test(image)) return 'The latte picture is missing or too big.';
  return { name, score, parts, image };
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function read(view, opts) {
  const [ids] = await redis([view === 'recent' ? ['LRANGE', RECENT, 0, SHOW - 1] : ['ZREVRANGE', TOP, 0, SHOW - 1]], opts);
  if (!ids?.length) return [];
  const [raw] = await redis([['MGET', ...ids.map(entryKey)]], opts);
  return raw.filter(Boolean).map((s) => JSON.parse(s));
}

async function save(entry, ip, opts) {
  const rateKey = `latte:rate:${ip}`;
  const [count] = await redis(
    [
      ['INCR', rateKey],
      ['EXPIRE', rateKey, 3600, 'NX'],
    ],
    opts,
  );
  if (count > SAVES_PER_HOUR) return { status: 429, body: { error: 'Too many saves from here. Try again in an hour.' } };

  const id = newId();
  const full = { id, ...entry, createdAt: new Date().toISOString() };
  // Score ties go to the earlier pour: the fraction is smaller for later saves.
  const rankScore = entry.score + 1 / (1 + Date.now() / 1e12);
  const [, , , rank] = await redis(
    [
      ['SET', entryKey(id), JSON.stringify(full)],
      ['ZADD', TOP, rankScore, id],
      ['LPUSH', RECENT, id],
      ['ZREVRANK', TOP, id],
    ],
    opts,
  );

  // Trim both boards, then delete entries that are on neither.
  const [lowIds, oldIds] = await redis(
    [
      ['ZRANGE', TOP, 0, -(KEEP + 1)],
      ['LRANGE', RECENT, KEEP, -1],
    ],
    opts,
  );
  const dropped = [...new Set([...(lowIds || []), ...(oldIds || [])])];
  const trim = [
    ['ZREMRANGEBYRANK', TOP, 0, -(KEEP + 1)],
    ['LTRIM', RECENT, 0, KEEP - 1],
  ];
  if (dropped.length) {
    const checks = await redis(
      dropped.flatMap((d) => [
        ['ZSCORE', TOP, d],
        ['LPOS', RECENT, d],
      ]),
      opts,
    );
    // After the trim, an id survives on top if it is not in lowIds, on recent if not in oldIds.
    const gone = dropped.filter((d, i) => {
      const onTop = checks[2 * i] !== null && !lowIds.includes(d);
      const onRecent = checks[2 * i + 1] !== null && !oldIds.includes(d);
      return !onTop && !onRecent;
    });
    if (gone.length) trim.push(['DEL', ...gone.map(entryKey)]);
  }
  await redis(trim, opts);

  return { status: 201, body: { entry: full, rank: rank == null || rank >= KEEP ? null : rank + 1 } };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ENV || !TOKEN_ENV) {
    return res.status(503).json({ error: 'The board is not set up yet.' });
  }
  try {
    if (req.method === 'GET') {
      const view = req.query?.view === 'recent' ? 'recent' : 'top';
      return res.status(200).json({ entries: await read(view) });
    }
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body);
      const entry = validate(body);
      if (typeof entry === 'string') return res.status(400).json({ error: entry });
      const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
      const out = await save(entry, ip);
      return res.status(out.status).json(out.body);
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Use GET or POST.' });
  } catch (err) {
    console.error('lattes api', err);
    return res.status(500).json({ error: 'The board is having a moment. Try again.' });
  }
}

// Exposed for tests.
export const _internal = { read, save, KEEP, SHOW };
