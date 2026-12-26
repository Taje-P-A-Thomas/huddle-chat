import type { Chat, Message, Person } from './types';

export const ME = 'me';
export const LIVE_CHAT_ID = 'live-lobby';

export const people: Person[] = [
  { id: 'maya', name: 'Maya Chen', gradient: 1, bio: 'Product designer · coffee snob', online: true },
  { id: 'jordan', name: 'Jordan Reid', gradient: 2, bio: 'Morning runs, late-night code', online: true },
  {
    id: 'priya',
    name: 'Priya Nair',
    gradient: 4,
    bio: 'PM at a fintech startup',
    online: false,
    lastSeen: Date.now() - 1000 * 60 * 42,
  },
  { id: 'leo', name: 'Leo Martins', gradient: 3, bio: 'Bass player. Ask me about vinyl.', online: true },
  {
    id: 'ava',
    name: 'Ava Brooks',
    gradient: 5,
    bio: 'Travelling · Lisbon this month',
    online: false,
    lastSeen: Date.now() - 1000 * 60 * 60 * 5,
  },
];

const min = 60 * 1000;
const now = Date.now();

export const seedChats: Chat[] = [
  { id: 'c-maya', title: 'Maya Chen', memberIds: ['maya'], gradient: 1, unread: 2, typing: [], pinned: true },
  {
    id: 'c-crew',
    title: 'Weekend Crew',
    memberIds: ['maya', 'jordan', 'leo'],
    isGroup: true,
    gradient: 0,
    unread: 3,
    typing: [],
  },
  {
    id: LIVE_CHAT_ID,
    title: 'Live Lobby',
    memberIds: [],
    isGroup: true,
    isLive: true,
    gradient: 5,
    unread: 0,
    typing: [],
  },
  { id: 'c-jordan', title: 'Jordan Reid', memberIds: ['jordan'], gradient: 2, unread: 0, typing: [] },
  { id: 'c-priya', title: 'Priya Nair', memberIds: ['priya'], gradient: 4, unread: 0, typing: [] },
  { id: 'c-leo', title: 'Leo Martins', memberIds: ['leo'], gradient: 3, unread: 0, typing: [] },
];

const m = (
  id: string,
  chatId: string,
  senderId: string,
  text: string,
  ago: number,
  status: Message['status'] = 'read',
  reactions?: Record<string, string>,
): Message => ({
  id,
  chatId,
  senderId,
  text,
  createdAt: now - ago * min,
  status,
  reactions,
});

export const seedMessages: Message[] = [
  m('s1', 'c-maya', 'maya', 'Hey! Did you see the new onboarding mockups?', 190),
  m('s2', 'c-maya', ME, 'Just opened them. The colour palette is so good 🔥', 185),
  m('s3', 'c-maya', 'maya', 'Thank you!! Took forever to get the gradients right', 184, 'read', { me: '❤️' }),
  m('s4', 'c-maya', ME, 'Can we walk through the flow tomorrow?', 60),
  m('s5', 'c-maya', 'maya', 'Yes! 10am works?', 8, 'delivered'),
  m('s6', 'c-maya', 'maya', "I'll bring the prototype on my phone", 7, 'delivered'),

  m('g1', 'c-crew', 'jordan', 'Beach Saturday? Forecast says sunny ☀️', 300),
  m('g2', 'c-crew', 'leo', "I'm in. I'll bring the speaker", 290),
  m('g3', 'c-crew', ME, 'Count me in, I can drive', 280),
  m('g4', 'c-crew', 'maya', 'Same! Leaving at 9?', 30, 'delivered'),
  m('g5', 'c-crew', 'jordan', '9 is perfect', 25, 'delivered'),
  m('g6', 'c-crew', 'leo', 'Who is bringing snacks 👀', 12, 'delivered'),

  m('j1', 'c-jordan', 'jordan', 'Ran 10k this morning, new PB!', 60 * 26),
  m('j2', 'c-jordan', ME, "Let's go!! What was the time?", 60 * 26 - 2),
  m('j3', 'c-jordan', 'jordan', '48:12 💪', 60 * 26 - 4, 'read', { me: '🔥' }),

  m('p1', 'c-priya', ME, 'Sent you the deck for Thursday', 60 * 50),
  m('p2', 'c-priya', 'priya', 'Got it, thanks. Will review tonight', 60 * 49),

  m('l1', 'c-leo', 'leo', 'Found a mint copy of Kind of Blue at the market', 60 * 72),
  m('l2', 'c-leo', ME, 'No way. How much?', 60 * 71),
  m('l3', 'c-leo', 'leo', 'Steal. Come listen this weekend', 60 * 70),
];
