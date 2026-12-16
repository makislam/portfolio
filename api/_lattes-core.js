// The public latte wall: storage and validation, shared by the Vercel function (api/lattes.js)
// and the dev server (vite.config.js). Stored in Upstash Redis over its REST API, so it needs no
// packages. Without Redis credentials it keeps lattes in memory, which is only for local dev.
//
// Redis keys:
//   latte:<id>      JSON of one latte { id, name, score, parts, image, at }
//   lattes:best     sorted set of ids by score
//   lattes:new      sorted set of ids by time saved
//   lattes:rl:<ip>  counter for rate limiting

const MAX_KEPT = 500; // older, lower lattes past this are dropped
const MAX_IMAGE = 60_000; // characters of data URL
const RATE = { max: 5, windowSec: 600 }; // saves per IP per window
const LIST = 24;

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const configured = Boolean(REDIS_URL && REDIS_TOKEN);

// ---------- storage ----------

async function pipeline(commands) {
  const r = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  const out = await r.json();
  const failed = out.find((x) => x.error);
  if (failed) throw new Error(failed.error);
  return out.map((x) => x.result);
}

const memory = { items: new Map(), hits: new Map() };

const redisStore = {
  async hit(ip) {
    const [count] = await pipeline([
      ['INCR', `lattes:rl:${ip}`],
      ['EXPIRE', `lattes:rl:${ip}`, String(RATE.windowSec), 'NX'],
    ]);
    return count;
  },
  async add(latte) {
    await pipeline([
      ['SET', `latte:${latte.id}`, JSON.stringify(latte)],
      // Ties on score go to whoever got there first.
      ['ZADD', 'lattes:best', String(latte.score + (1 - latte.at / 1e13)), latte.id],
      ['ZADD', 'lattes:new', String(latte.at), latte.id],
    ]);
    // Keep the newest MAX_KEPT; anything older that also isn't in the top MAX_KEPT goes.
    const [count] = await pipeline([['ZCARD', 'lattes:new']]);
    if (count > MAX_KEPT) {
      const [old] = await pipeline([['ZRANGE', 'lattes:new', '0', String(count - MAX_KEPT - 1)]]);
      const [best] = await pipeline([['ZRANGE', 'lattes:best', '0', String(MAX_KEPT - 1), 'REV']]);
      const keep = new Set(best);
      const drop = old.filter((id) => !keep.has(id));
      if (drop.length) {
        await pipeline([
          ['DEL', ...drop.map((id) => `latte:${id}`)],
          ['ZREM', 'lattes:best', ...drop],
          ['ZREM', 'lattes:new', ...drop],
        ]);
      }
    }
  },
  async rank(id) {
    const [r] = await pipeline([['ZREVRANK', 'lattes:best', id]]);
    return r == null ? null : r + 1;
  },
  async list(sort, limit) {
    const key = sort === 'new' ? 'lattes:new' : 'lattes:best';
    const [ids] = await pipeline([['ZRANGE', key, '0', String(limit - 1), 'REV']]);
    if (!ids.length) return [];
    const [rows] = await pipeline([['MGET', ...ids.map((id) => `latte:${id}`)]]);
    return rows.filter(Boolean).map((r) => JSON.parse(r));
  },
  async remove(id) {
    await pipeline([
      ['DEL', `latte:${id}`],
      ['ZREM', 'lattes:best', id],
      ['ZREM', 'lattes:new', id],
    ]);
  },
};

const memoryStore = {
  async hit(ip) {
    const now = Date.now();
    const h = memory.hits.get(ip);
    if (!h || now > h.until) {
      memory.hits.set(ip, { count: 1, until: now + RATE.windowSec * 1000 });
      return 1;
    }
    h.count += 1;
    return h.count;
  },
  async add(latte) {
    memory.items.set(latte.id, latte);
  },
  async rank(id) {
    const all = await this.list('best', Infinity);
    const i = all.findIndex((l) => l.id === id);
    return i < 0 ? null : i + 1;
  },
  async list(sort, limit) {
    const all = [...memory.items.values()];
    all.sort(sort === 'new' ? (a, b) => b.at - a.at : (a, b) => b.score - a.score || a.at - b.at);
    return all.slice(0, limit);
  },
  async remove(id) {
    memory.items.delete(id);
  },
};

// ---------- validation ----------

// Words not allowed in names, checked with accents and look-alike digits folded away.
// ANYWHERE catches them inside other words; WHOLE only as a word on its own, so names like
// Dickens, Hancock, Essex, Grape or Ashton still get through.
const ANYWHERE = ['fuck', 'fuk', 'fck', 'phuck', 'shit', 'cunt', 'bitch', 'btch', 'nigg', 'retard', 'whore', 'faggot', 'tranny', 'hitler', 'porn'];
const WHOLE = ['dick', 'cock', 'sex', 'rape', 'nazi', 'kys', 'slut', 'fag', 'spic', 'kike', 'chink', 'twat', 'wank', 'penis', 'pussy', 'asshole', 'ass', 'sht', 'fack'];
const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o')
    .replace(/1|!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '');

export function cleanName(raw) {
  if (typeof raw !== 'string') return { error: 'Add your name.' };
  const name = raw.replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'Add your name.' };
  if ([...name].length > 24) return { error: 'Keep your name to 24 characters.' };
  if (!/^[\p{L}\p{N} .'\-_]+$/u.test(name)) return { error: 'Letters, numbers and spaces only.' };
  const words = name.split(' ').map(fold).filter(Boolean);
  const joined = words.join('');
  const squeeze = (w) => w.replace(/(.)\1+/g, '$1'); // "fuuuck" -> "fuck"
  const bad =
    ANYWHERE.some((w) => joined.includes(w) || squeeze(joined).includes(w)) ||
    words.some((w) => WHOLE.includes(w) || WHOLE.includes(squeeze(w)));
  if (bad) return { error: "Let's keep it friendly. Try another name." };
  return { name };
}

const clamp01 = (x) => Math.max(0, Math.min(1, Number(x) || 0));

function cleanLatte(body) {
  const n = cleanName(body?.name);
  if (n.error) return n;
  const image = body?.image;
  if (typeof image !== 'string' || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(image)) {
    return { error: 'That latte picture didn’t come through.' };
  }
  if (image.length > MAX_IMAGE) return { error: 'That latte picture is too large.' };
  const p = body?.parts ?? {};
  const parts = Object.fromEntries(
    ['grind', 'tamp', 'pull', 'steam', 'art'].map((k) => [k, Math.round(clamp01(p[k]) * 100)]),
  );
  // The score is worked out here from the parts, the same way the game does.
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0) / 5);
  return { latte: { name: n.name, score, parts, image } };
}

// ---------- request handling ----------

// Takes a plain request description and returns { status, json }.
export async function handle({ method, query = {}, body, ip = 'unknown', auth }) {
  const store = configured ? redisStore : memoryStore;
  if (!configured && process.env.VERCEL) {
    return { status: 503, json: { error: 'The latte wall isn’t set up yet.' } };
  }
  try {
    if (method === 'GET') {
      const limit = Math.min(LIST, Math.max(1, Number(query.limit) || LIST));
      const lattes = await store.list(query.sort === 'new' ? 'new' : 'best', limit);
      return { status: 200, json: { lattes } };
    }
    if (method === 'POST') {
      const c = cleanLatte(body);
      if (c.error) return { status: 400, json: { error: c.error } };
      if ((await store.hit(ip)) > RATE.max) {
        return { status: 429, json: { error: 'That’s a lot of lattes. Try again in a few minutes.' } };
      }
      const latte = { id: crypto.randomUUID().slice(0, 12), ...c.latte, at: Date.now() };
      await store.add(latte);
      return { status: 201, json: { latte, rank: await store.rank(latte.id) } };
    }
    // Moderation: DELETE /api/lattes?id=... with "Authorization: Bearer <LATTE_ADMIN_TOKEN>".
    if (method === 'DELETE') {
      const token = process.env.LATTE_ADMIN_TOKEN;
      if (!token || auth !== `Bearer ${token}`) return { status: 401, json: { error: 'Not allowed.' } };
      if (!query.id) return { status: 400, json: { error: 'Which latte?' } };
      await store.remove(String(query.id));
      return { status: 200, json: { ok: true } };
    }
    return { status: 405, json: { error: 'Method not allowed.' } };
  } catch (e) {
    console.error('lattes:', e);
    return { status: 500, json: { error: 'Couldn’t reach the latte wall. Try again soon.' } };
  }
}
