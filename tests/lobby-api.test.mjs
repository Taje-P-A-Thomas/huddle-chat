// The Vercel function in api/lobby.js, run against a pretend Neon database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const db = { rows: [], nextId: 1, queries: [] };
const fakeSql = (strings, ...values) => {
  const text = strings.join('?');
  db.queries.push(text);
  if (text.startsWith('insert')) {
    const row = { id: db.nextId++, body: JSON.parse(values[0]), at: Date.now() };
    db.rows.push(row);
    return Promise.resolve([{ id: row.id }]);
  }
  if (text.includes('max(id)')) return Promise.resolve([{ id: db.rows.at(-1)?.id ?? 0 }]);
  if (text.includes('where id > ?')) return Promise.resolve(db.rows.filter((r) => r.id > values[0]));
  if (text.includes("body->>'kind' = 'msg'"))
    return Promise.resolve(db.rows.filter((r) => r.body.kind === 'msg').reverse());
  if (text.includes('where id = ?')) return Promise.resolve(db.rows.filter((r) => r.id === values[0]));
  return Promise.resolve([]);
};
require.cache[require.resolve('@neondatabase/serverless')] = {
  id: 'neon-stand-in',
  loaded: true,
  exports: { neon: () => fakeSql },
};
const handler = require('../api/lobby.js');

function call({ method = 'GET', body, query = {} } = {}) {
  return new Promise((resolve) => {
    const res = {
      headers: {},
      statusCode: 200,
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        resolve({ status: this.statusCode, headers: this.headers, data });
      },
      end() {
        resolve({ status: this.statusCode, headers: this.headers });
      },
    };
    handler({ method, body, query }, res);
  });
}

const msg = (text, id = 'm1') => ({ kind: 'msg', message: { id, text }, from: { id: 'u1', name: 'Kim' } });

describe('lobby relay API', () => {
  beforeEach(() => {
    process.env.DATABASE_URL = 'postgres://stand-in';
    db.rows = [];
    db.nextId = 1;
  });
  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it('answers CORS preflight', async () => {
    const r = await call({ method: 'OPTIONS' });
    assert.equal(r.status, 204);
    assert.equal(r.headers['Access-Control-Allow-Origin'], '*');
  });

  it('reports when no database is configured', async () => {
    delete process.env.DATABASE_URL;
    assert.equal((await call()).status, 503);
  });

  it('rejects unknown, oversized or malformed events', async () => {
    assert.equal((await call({ method: 'POST', body: { kind: 'hack' } })).status, 400);
    assert.equal((await call({ method: 'POST', body: msg('x'.repeat(5000)) })).status, 400);
    assert.deepEqual((await call({ method: 'POST', body: 'not json at all' })).data, { error: 'relay error' });
  });

  it('stores real messages but skips bare test pings', async () => {
    const saved = await call({ method: 'POST', body: JSON.stringify(msg('Hello lobby')) });
    assert.deepEqual(saved.data, { id: 1 });
    const skipped = await call({ method: 'POST', body: msg('test 123') });
    assert.deepEqual(skipped.data, { id: 0, skipped: true });
    assert.equal(db.rows.length, 1);
  });

  it('returns events after a cursor', async () => {
    await call({ method: 'POST', body: msg('one', 'a') });
    await call({ method: 'POST', body: { kind: 'typing', from: 'u1', typing: true } });
    const r = await call({ query: { after: '1' } });
    assert.equal(r.data.cursor, 2);
    assert.deepEqual(
      r.data.events.map((e) => e.kind),
      ['typing'],
    );
    const empty = await call({ query: { after: '2' } });
    assert.deepEqual(empty.data, { cursor: 2, events: [] });
  });

  it('starts new clients at the latest event with recent messages', async () => {
    await call({ method: 'POST', body: msg('first', 'a') });
    await call({ method: 'POST', body: msg('second', 'b') });
    const r = await call();
    assert.equal(r.data.cursor, 2);
    assert.deepEqual(
      r.data.events.map((e) => e.message.text),
      ['first', 'second'],
    );
  });
});
