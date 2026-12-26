import type { Message, NetEvent, Profile } from './types';
import { LIVE_CHAT_ID } from './seed';

type Emit = (e: NetEvent) => void;
type Wire =
  | { kind: 'hello'; from: Profile }
  | { kind: 'here'; from: Profile }
  | { kind: 'bye'; from: string }
  | { kind: 'msg'; message: Message; from: Profile }
  | { kind: 'typing'; from: string; typing: boolean }
  | { kind: 'read'; from: string; ids: string[] }
  | { kind: 'react'; from: string; messageId: string; emoji: string | null };

/** The free cloud relay (a Vercel function over a free Neon Postgres table), used by default. */
export const CLOUD_RELAY =
  typeof window !== 'undefined' &&
  typeof window.location !== 'undefined' &&
  /^huddle-chat(-[a-z0-9-]+)?\.vercel\.app$/.test(window.location.hostname)
    ? '/api/lobby'
    : 'https://huddle-chat-five.vercel.app/api/lobby';

/**
 * Real-time transport for the Live Lobby.
 * - By default: the cloud relay, so phones and browsers anywhere chat live (polls every 2 seconds).
 * - On web, also a BroadcastChannel, so tabs in one browser update instantly.
 * - With your own server URL in Settings: WebSocket to the relay in /server.
 */
export class LiveTransport {
  private ws?: WebSocket;
  private bc?: BroadcastChannel;
  private retry?: ReturnType<typeof setTimeout>;
  private closed = false;
  public mode: 'server' | 'cloud' | 'tabs' | 'off' = 'off';
  private cursor = -1;
  private poller?: ReturnType<typeof setTimeout>;
  private seen = new Set<string>();
  private cloudOk = false;
  private lastHere = 0;

  constructor(
    private emit: Emit,
    private me: Profile,
    private url: string,
    private onMode: (m: LiveTransport['mode']) => void,
  ) {}

  start() {
    this.closed = false;
    if (this.url) {
      this.openSocket();
      return;
    }
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel('huddle-live');
      this.bc.onmessage = (e) => this.handle(e.data as Wire);
      this.setMode('tabs');
    }
    this.post({ kind: 'hello', from: this.me });
    this.poll();
  }

  private relayUrl() {
    const g = globalThis as { __HUDDLE_RELAY__?: string };
    return g.__HUDDLE_RELAY__ ?? CLOUD_RELAY;
  }

  private cloudMode(ok: boolean) {
    this.cloudOk = ok;
    this.setMode(ok ? 'cloud' : this.bc ? 'tabs' : 'off');
  }

  private async poll() {
    if (this.closed) return;
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    if (!hidden) {
      try {
        const r = await fetch(`${this.relayUrl()}${this.cursor >= 0 ? `?after=${this.cursor}` : ''}`, {
          cache: 'no-store',
        });
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as { cursor: number; events: (Wire & { id: number })[] };
        const first = this.cursor < 0;
        this.cursor = j.cursor;
        if (!this.cloudOk) this.cloudMode(true);
        if (first) this.cloudPost({ kind: 'hello', from: this.me });
        j.events.forEach((e) => this.handle(e));
        // stay visible to newcomers
        if (Date.now() - this.lastHere > 25000) {
          this.lastHere = Date.now();
          this.cloudPost({ kind: 'here', from: this.me });
        }
      } catch {
        if (this.cloudOk || this.mode === 'off') this.cloudMode(false);
      }
    }
    if (!this.closed) this.poller = setTimeout(() => this.poll(), this.cloudOk ? 2000 : 6000);
  }

  private cloudPost(w: Wire) {
    if (this.url) return;
    fetch(this.relayUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
      })
      .catch(() => {
        /* the next poll shows whether the relay is up */
      });
  }

  private setMode(m: LiveTransport['mode']) {
    this.mode = m;
    this.onMode(m);
  }

  private openSocket() {
    try {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      ws.onopen = () => {
        this.setMode('server');
        this.post({ kind: 'hello', from: this.me });
      };
      ws.onmessage = (e) => {
        try {
          this.handle(JSON.parse(String(e.data)));
        } catch {
          /* ignore bad frames */
        }
      };
      ws.onclose = () => {
        this.setMode('off');
        if (!this.closed) this.retry = setTimeout(() => this.openSocket(), 3000);
      };
      ws.onerror = () => ws.close();
    } catch {
      this.setMode('off');
    }
  }

  stop() {
    this.closed = true;
    this.post({ kind: 'bye', from: this.me.id });
    if (this.retry) clearTimeout(this.retry);
    if (this.poller) clearTimeout(this.poller);
    this.ws?.close();
    this.bc?.close();
  }

  private post(w: Wire) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(w));
    this.bc?.postMessage(w);
    if (!this.url && w.kind !== 'hello')
      this.cloudPost(
        w.kind === 'msg' && w.message.imageUri
          ? { ...w, message: { ...w.message, imageUri: undefined, text: w.message.text || '📷 Photo' } }
          : w,
      );
  }

  private handle(w: Wire) {
    switch (w.kind) {
      case 'hello':
        if (w.from.id === this.me.id) return;
        this.emit({ type: 'presence', userId: w.from.id, online: true, name: w.from.name, gradient: w.from.gradient });
        // answer so the newcomer sees us too
        this.post({ kind: 'here', from: this.me });
        return;
      case 'here':
        if (w.from.id === this.me.id) return;
        this.emit({ type: 'presence', userId: w.from.id, online: true, name: w.from.name, gradient: w.from.gradient });
        return;
      case 'bye':
        this.emit({ type: 'presence', userId: w.from, online: false });
        return;
      case 'msg':
        if (w.from.id === this.me.id) return;
        if (isTestChatter(w.message.text)) return; // keep the public room free of "test" pings
        if (this.seen.has(w.message.id)) return; // the same message can arrive by tab and by relay
        this.seen.add(w.message.id);
        this.emit({ type: 'presence', userId: w.from.id, online: true, name: w.from.name, gradient: w.from.gradient });
        this.emit({ type: 'message', message: { ...w.message, status: 'delivered' } });
        return;
      case 'typing':
        if (w.from === this.me.id) return;
        this.emit({ type: 'presence', userId: w.from, online: true });
        this.emit({ type: 'typing', chatId: LIVE_CHAT_ID, userId: w.from, typing: w.typing });
        return;
      case 'read':
        if (w.from === this.me.id) return;
        w.ids.forEach((id) => this.emit({ type: 'status', chatId: LIVE_CHAT_ID, messageId: id, status: 'read' }));
        return;
      case 'react':
        if (w.from === this.me.id) return;
        this.emit({ type: 'reaction', chatId: LIVE_CHAT_ID, messageId: w.messageId, userId: w.from, emoji: w.emoji });
    }
  }

  send(message: Message) {
    this.post({ kind: 'msg', message, from: this.me });
    if (this.mode !== 'off') {
      setTimeout(() => this.emit({ type: 'status', chatId: LIVE_CHAT_ID, messageId: message.id, status: 'sent' }), 60);
      setTimeout(
        () => this.emit({ type: 'status', chatId: LIVE_CHAT_ID, messageId: message.id, status: 'delivered' }),
        200,
      );
    }
  }
  typing(typing: boolean) {
    this.post({ kind: 'typing', from: this.me.id, typing });
  }
  read(ids: string[]) {
    if (ids.length) this.post({ kind: 'read', from: this.me.id, ids });
  }
  react(messageId: string, emoji: string | null) {
    this.post({ kind: 'react', from: this.me.id, messageId, emoji });
  }
}

/** Bare test pings ("test", "QA test message", "lobby test") are hidden from the public lobby. */
export function isTestChatter(text?: string) {
  return !!text && /^\s*(qa|dev|lobby)?\s*(lobby\s+)?test(ing)?(\s+(message|msg|lobby))?\s*\d*[.!]*\s*$/i.test(text);
}
