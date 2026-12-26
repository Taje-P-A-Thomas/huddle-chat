// Live Lobby relay: a tiny message board in Postgres (free Neon), so phones and browsers
// anywhere can chat live. Clients POST each event and poll for new ones every couple of seconds.
const { neon } = require('@neondatabase/serverless');

const KINDS = new Set(['hello', 'here', 'bye', 'msg', 'typing', 'read', 'react', 'ping']);
const TEST = /^\s*(qa|dev|lobby)?\s*(lobby\s+)?test(ing)?(\s+(message|msg|lobby))?\s*\d*[.!]*\s*$/i;
const isTest = (b) => b && b.kind === 'msg' && TEST.test((b.message && b.message.text) || '');
let sql;
const db = () => (sql ||= neon(process.env.DATABASE_URL));

function clean(w) {
  if (!w || typeof w !== 'object' || !KINDS.has(w.kind)) return null;
  const s = JSON.stringify(w);
  if (s.length > 4000) return null; // text only; photos stay on the sender's device
  return s;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'not configured' });
  try {
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const s = clean(body);
      if (!s) return res.status(400).json({ error: 'bad event' });
      // bare "test" pings aren't stored, so the public lobby never shows them
      if (isTest(body)) return res.status(200).json({ id: 0, skipped: true });
      const [row] = await db()`insert into lobby_events (body) values (${s}::jsonb) returning id`;
      if (Math.random() < 0.05) await db()`delete from lobby_events where at < now() - interval '2 hours'`;
      return res.status(200).json({ id: Number(row.id) });
    }
    if (req.query.selftest) {
      const [row] =
        await db()`insert into lobby_events (body) values (${JSON.stringify({ kind: 'ping' })}::jsonb) returning id`;
      const back = await db()`select id from lobby_events where id = ${row.id}`;
      return res.status(200).json({ ok: back.length === 1 });
    }
    const after = Number(req.query.after);
    if (!Number.isFinite(after) || after < 0) {
      // a new client starts from now, plus the last hour's messages so the room isn't empty
      const [top] = await db()`select coalesce(max(id), 0) as id from lobby_events`;
      const recent =
        await db()`select id, body from lobby_events where at > now() - interval '1 hour' and body->>'kind' = 'msg' order by id desc limit 30`;
      return res.status(200).json({
        cursor: Number(top.id),
        events: recent
          .reverse()
          .filter((r) => !isTest(r.body))
          .map((r) => ({ id: Number(r.id), ...r.body })),
      });
    }
    const rows = await db()`select id, body from lobby_events where id > ${after} order by id limit 100`;
    return res.status(200).json({
      cursor: rows.length ? Number(rows[rows.length - 1].id) : after,
      events: rows.filter((r) => !isTest(r.body)).map((r) => ({ id: Number(r.id), ...r.body })),
    });
  } catch (e) {
    return res.status(500).json({ error: 'relay error' });
  }
};
