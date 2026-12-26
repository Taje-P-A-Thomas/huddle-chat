import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { LiveTransport, isTestChatter } from '../src/lib/live.ts';
import { LIVE_CHAT_ID, ME, people, seedChats, seedMessages } from '../src/lib/seed.ts';
import { SimulatedNetwork } from '../src/lib/simulated.ts';

describe('seed data', () => {
  it('links every chat member and message to a known person', () => {
    const ids = new Set(people.map((p) => p.id));
    const chats = new Set(seedChats.map((c) => c.id));
    assert.ok(chats.has(LIVE_CHAT_ID));
    for (const c of seedChats) for (const id of c.memberIds) assert.ok(ids.has(id), `${c.id} member ${id}`);
    for (const m of seedMessages) {
      assert.ok(chats.has(m.chatId), `message ${m.id} chat`);
      assert.ok(m.senderId === ME || ids.has(m.senderId), `message ${m.id} sender`);
    }
    assert.equal(new Set(seedMessages.map((m) => m.id)).size, seedMessages.length);
  });
});

describe('live lobby', () => {
  const me = { id: 'me-1', name: 'Taje', gradient: 2, bio: '' };
  const them = { id: 'u-2', name: 'Kim', gradient: 4, bio: '' };
  let events;
  let transport;
  let posts;

  beforeEach(() => {
    events = [];
    posts = [];
    mock.method(globalThis, 'fetch', async (url, init) => {
      if (init?.method === 'POST') posts.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ cursor: 0, events: [] }) };
    });
    transport = new LiveTransport(
      (e) => events.push(e),
      me,
      '',
      () => {},
    );
  });
  afterEach(() => mock.restoreAll());

  it('hides bare test pings', () => {
    for (const t of ['test', 'Test 2', 'QA test message', 'lobby test!', 'testing'])
      assert.equal(isTestChatter(t), true, t);
    for (const t of ['test the new build?', 'Hello', '', undefined]) assert.equal(isTestChatter(t), false, String(t));
  });

  it('shows a newcomer as online and answers with "here"', async () => {
    transport.handle({ kind: 'hello', from: them });
    assert.deepEqual(events, [{ type: 'presence', userId: 'u-2', online: true, name: 'Kim', gradient: 4 }]);
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(posts, [{ kind: 'here', from: me }]);
  });

  it('delivers messages once, ignoring echoes and test pings', () => {
    const message = { id: 'm1', chatId: LIVE_CHAT_ID, senderId: 'u-2', text: 'Hi all', createdAt: 1, status: 'sent' };
    transport.handle({ kind: 'msg', message, from: them });
    transport.handle({ kind: 'msg', message, from: them }); // same message again from another channel
    transport.handle({ kind: 'msg', message: { ...message, id: 'm2', text: 'test' }, from: them });
    transport.handle({ kind: 'msg', message: { ...message, id: 'm3' }, from: me });
    const delivered = events.filter((e) => e.type === 'message');
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].message.status, 'delivered');
  });

  it('turns typing, read receipts, reactions and goodbyes into app events', () => {
    transport.handle({ kind: 'typing', from: 'u-2', typing: true });
    transport.handle({ kind: 'read', from: 'u-2', ids: ['a', 'b'] });
    transport.handle({ kind: 'react', from: 'u-2', messageId: 'a', emoji: '🔥' });
    transport.handle({ kind: 'bye', from: 'u-2' });
    assert.deepEqual(
      events.map((e) => e.type),
      ['presence', 'typing', 'status', 'status', 'reaction', 'presence'],
    );
    assert.equal(events.at(-1).online, false);
  });

  it('sends photos to the relay as text only', async () => {
    transport.send({
      id: 'p1',
      chatId: LIVE_CHAT_ID,
      senderId: me.id,
      imageUri: 'file:///photo.jpg',
      createdAt: 1,
      status: 'sending',
    });
    await new Promise((r) => setImmediate(r));
    assert.equal(posts[0].message.imageUri, undefined);
    assert.equal(posts[0].message.text, '📷 Photo');
  });
});

describe('simulated contacts', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 }));
  afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  const chat = (id) => seedChats.find((c) => c.id === id);

  it('acknowledges, delivers, reads and replies when the contact is online', () => {
    mock.method(Math, 'random', () => 0);
    const events = [];
    const net = new SimulatedNetwork(
      (e) => events.push(e),
      chat,
      () => true,
    );
    net.send({ id: 'x1', chatId: 'c-maya', senderId: ME, text: 'hey', createdAt: 0, status: 'sending' });
    mock.timers.tick(10_000);
    const statuses = events.filter((e) => e.type === 'status').map((e) => e.status);
    assert.deepEqual(statuses, ['sent', 'delivered', 'read']);
    const reply = events.find((e) => e.type === 'message');
    assert.equal(reply.message.senderId, 'maya');
    assert.equal(reply.message.text, 'Heyyy 👋');
    net.stop();
  });

  it('only delivers to an offline contact, with no reply or read receipt', () => {
    const events = [];
    const net = new SimulatedNetwork(
      (e) => events.push(e),
      chat,
      () => true,
    );
    net.send({ id: 'x2', chatId: 'c-priya', senderId: ME, text: 'you there?', createdAt: 0, status: 'sending' });
    mock.timers.tick(10_000);
    assert.deepEqual(
      events.map((e) => e.status),
      ['sent', 'delivered'],
    );
    net.stop();
  });

  it('skips read receipts when they are turned off', () => {
    mock.method(Math, 'random', () => 0.99);
    const events = [];
    const net = new SimulatedNetwork(
      (e) => events.push(e),
      chat,
      () => false,
    );
    net.send({ id: 'x3', chatId: 'c-maya', senderId: ME, text: 'ok', createdAt: 0, status: 'sending' });
    mock.timers.tick(10_000);
    assert.ok(!events.some((e) => e.type === 'status' && e.status === 'read'));
    net.stop();
  });
});
