import { uid } from './id';
import { ME, people } from './seed';
import type { Chat, Message, NetEvent } from './types';

type Emit = (e: NetEvent) => void;

const replies: { match: RegExp; say: string[] }[] = [
  {
    match: /\b(hi|hey|hello|yo|sup)\b/i,
    say: ['Heyyy 👋', "Hey you! What's up?", 'Hi! Good timing, I was about to text you'],
  },
  {
    match: /\?$/,
    say: [
      'Hmm good question, let me think 🤔',
      'Honestly? Yes.',
      'I think so! Want me to check?',
      'Not sure yet, will let you know soon',
    ],
  },
  {
    match: /(lunch|dinner|food|eat|coffee)/i,
    say: ['I could eat 😋 where?', 'Coffee sounds perfect, the usual spot?', "Only if it's tacos"],
  },
  { match: /(thanks|thank you|ty)\b/i, say: ['Anytime! 🙌', 'Of course ❤️', 'You owe me a coffee 😄'] },
  { match: /(lol|haha|😂|🤣)/i, say: ['😂😂', "Stop I'm crying", 'LOL'] },
  {
    match: /(tomorrow|tonight|weekend|saturday|sunday)/i,
    say: ['Works for me!', "Let me check my calendar, I think I'm free", "Perfect, it's a plan 📅"],
  },
  { match: /(photo|pic|image)/i, say: ['Send it!', 'Ooh show me'] },
];
const generic = [
  'Love that',
  'Haha true',
  'Wait really?',
  'Okay okay 👀',
  'Agreed 100%',
  'Ha, classic',
  'Sounds good to me',
  'Tell me more',
];
const photoReplies = ['Wow that looks amazing 😍', 'Where is this?!', "Okay that's a great shot", 'Saving this 📸'];
const unprompted: Record<string, string[]> = {
  maya: ['Quick q: dark mode or light mode for the dashboard?', 'Just sent you the updated Figma link'],
  jordan: ['Anyone up for a run at 6?', 'Did you watch the game last night?!'],
  leo: ['New track dropping Friday 🎸', 'You coming to the show?'],
};

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function replyFor(text?: string, image?: boolean) {
  if (image) return pick(photoReplies);
  if (!text) return pick(generic);
  for (const r of replies) if (r.match.test(text.trim())) return pick(r.say);
  return pick(generic);
}

/**
 * A fake backend that behaves like a real chat server: it acknowledges,
 * delivers, marks read, shows typing and replies, with realistic delays.
 * Swap it for WebSocket/Firebase/Supabase without touching the UI.
 */
export class SimulatedNetwork {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private ambient?: ReturnType<typeof setInterval>;
  constructor(
    private emit: Emit,
    private getChat: (id: string) => Chat | undefined,
    private receiptsOn: () => boolean,
  ) {}

  start() {
    this.ambient = setInterval(() => this.ambientTick(), 45000);
    // presence flicker so online dots feel alive
    this.later(() => this.emit({ type: 'presence', userId: 'priya', online: true }), 20000);
  }

  stop() {
    this.timers.forEach(clearTimeout);
    if (this.ambient) clearInterval(this.ambient);
  }

  private later(fn: () => void, ms: number) {
    this.timers.push(setTimeout(fn, ms));
  }

  send(msg: Message) {
    const chat = this.getChat(msg.chatId);
    if (!chat) return;
    this.later(() => this.emit({ type: 'status', chatId: msg.chatId, messageId: msg.id, status: 'sent' }), 250);
    const online = chat.memberIds.map((id) => people.find((p) => p.id === id)).filter((p) => p?.online);
    if (online.length === 0) {
      // offline contact: delivered later, no reply until they "come online"
      this.later(() => this.emit({ type: 'status', chatId: msg.chatId, messageId: msg.id, status: 'delivered' }), 4000);
      return;
    }
    this.later(() => this.emit({ type: 'status', chatId: msg.chatId, messageId: msg.id, status: 'delivered' }), 700);
    this.later(
      () => {
        if (this.receiptsOn()) this.emit({ type: 'status', chatId: msg.chatId, messageId: msg.id, status: 'read' });
      },
      1600 + Math.random() * 1200,
    );

    const responder = pick(online)!;
    const text = replyFor(msg.text, !!msg.imageUri);
    const typeStart = 2200 + Math.random() * 800;
    const typeFor = Math.min(900 + text.length * 45, 3500);
    this.later(() => this.emit({ type: 'typing', chatId: msg.chatId, userId: responder.id, typing: true }), typeStart);
    this.later(() => {
      this.emit({ type: 'typing', chatId: msg.chatId, userId: responder.id, typing: false });
      this.emit({
        type: 'message',
        message: {
          id: uid('m'),
          chatId: msg.chatId,
          senderId: responder.id,
          text,
          createdAt: Date.now(),
          status: 'delivered',
        },
      });
      // in groups, sometimes a second person chimes in
      if (chat.isGroup && online.length > 1 && Math.random() < 0.5) {
        const other = pick(online.filter((p) => p!.id !== responder.id))!;
        this.later(() => this.emit({ type: 'typing', chatId: msg.chatId, userId: other.id, typing: true }), 900);
        this.later(() => {
          this.emit({ type: 'typing', chatId: msg.chatId, userId: other.id, typing: false });
          this.emit({
            type: 'message',
            message: {
              id: uid('m'),
              chatId: msg.chatId,
              senderId: other.id,
              text: pick(generic),
              createdAt: Date.now(),
              status: 'delivered',
            },
          });
        }, 2600);
      }
      // occasionally react to your message
      if (Math.random() < 0.3)
        this.emit({
          type: 'reaction',
          chatId: msg.chatId,
          messageId: msg.id,
          userId: responder.id,
          emoji: pick(['❤️', '😂', '👍', '🔥']),
        });
    }, typeStart + typeFor);
  }

  typing(_chatId: string, _typing: boolean) {
    /* the simulated peers don't care that you are typing */
  }

  private ambientTick() {
    if (Math.random() > 0.35) return;
    const who = pick(Object.keys(unprompted));
    const chatId = `c-${who}`;
    if (!this.getChat(chatId)) return;
    const text = pick(unprompted[who]);
    this.emit({ type: 'typing', chatId, userId: who, typing: true });
    this.later(() => {
      this.emit({ type: 'typing', chatId, userId: who, typing: false });
      this.emit({
        type: 'message',
        message: { id: uid('m'), chatId, senderId: who, text, createdAt: Date.now(), status: 'delivered' },
      });
    }, 2500);
  }
}

export { ME };
