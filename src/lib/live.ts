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

/**
 * Real-time transport for the Live Lobby.
 * - With a server URL: WebSocket to the relay in /server (any device, anywhere).
 * - On web with no URL: BroadcastChannel, so two browser tabs chat live.
 */
export class LiveTransport {
  private ws?: WebSocket;
  private bc?: BroadcastChannel;
  private retry?: ReturnType<typeof setTimeout>;
  private closed = false;
  public mode: 'server' | 'tabs' | 'off' = 'off';

  constructor(private emit: Emit, private me: Profile, private url: string, private onMode: (m: LiveTransport['mode']) => void) {}

  start() {
    this.closed = false;
    if (this.url) this.openSocket();
    else if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel('huddle-live');
      this.bc.onmessage = (e) => this.handle(e.data as Wire);
      this.setMode('tabs');
      this.post({ kind: 'hello', from: this.me });
    } else this.setMode('off');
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
        try { this.handle(JSON.parse(String(e.data))); } catch { /* ignore bad frames */ }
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
    this.ws?.close();
    this.bc?.close();
  }

  private post(w: Wire) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(w));
    this.bc?.postMessage(w);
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
      setTimeout(() => this.emit({ type: 'status', chatId: LIVE_CHAT_ID, messageId: message.id, status: 'delivered' }), 200);
    }
  }
  typing(typing: boolean) { this.post({ kind: 'typing', from: this.me.id, typing }); }
  read(ids: string[]) { if (ids.length) this.post({ kind: 'read', from: this.me.id, ids }); }
  react(messageId: string, emoji: string | null) { this.post({ kind: 'react', from: this.me.id, messageId, emoji }); }
}
