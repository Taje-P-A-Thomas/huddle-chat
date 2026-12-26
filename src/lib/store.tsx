import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { uid } from './id';
import { isTestChatter, LiveTransport } from './live';
import { notifyMessage, setupNotifications } from './notify';
import { LIVE_CHAT_ID, ME, people as seedPeople, seedChats, seedMessages } from './seed';
import { SimulatedNetwork } from './simulated';
import type { Chat, Message, MessageStatus, NetEvent, Person, Profile, Settings } from './types';

const KEY = 'huddle:v1';
const rank: Record<MessageStatus, number> = { sending: 0, sent: 1, delivered: 2, read: 3 };

type Banner = { chatId: string; title: string; body: string; gradient: number } | null;

type Store = {
  hydrated: boolean;
  profile: Profile | null;
  settings: Settings;
  chats: Chat[];
  messages: Record<string, Message[]>;
  people: Record<string, Person>;
  liveMode: LiveTransport['mode'];
  banner: Banner;
  dismissBanner: () => void;
  setActiveChat: (id: string | null) => void;
  createProfile: (name: string, gradient: number, bio?: string) => void;
  updateProfile: (p: Partial<Profile>) => void;
  updateSettings: (s: Partial<Settings>) => void;
  send: (chatId: string, input: { text?: string; imageUri?: string; imageData?: string }) => void;
  setTyping: (chatId: string, typing: boolean) => void;
  react: (chatId: string, messageId: string, emoji: string) => void;
  deleteMessage: (chatId: string, messageId: string) => void;
  togglePin: (chatId: string) => void;
  toggleMute: (chatId: string) => void;
  startChat: (personIds: string[], title?: string) => string;
  reset: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

/**
 * On the web, tabs share storage (and so the same profile). Give each tab its
 * own live identity so two tabs can chat with each other as two people.
 */
let tabTag: string | null = null;
function liveIdentity(p: Profile): Profile {
  if (Platform.OS !== 'web' || typeof sessionStorage === 'undefined') return p;
  if (!tabTag) {
    tabTag = sessionStorage.getItem('huddle-tab') || String(10 + Math.floor(Math.random() * 90));
    sessionStorage.setItem('huddle-tab', tabTag);
  }
  return { ...p, id: `${p.id}-t${tabTag}` };
}

const defaultSettings: Settings = { notifications: true, readReceipts: true, liveServerUrl: '' };

function groupMessages(list: Message[]) {
  const out: Record<string, Message[]> = {};
  for (const msg of list) (out[msg.chatId] ||= []).push(msg);
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.createdAt - b.createdAt);
  return out;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [chats, setChats] = useState<Chat[]>(seedChats);
  const [messages, setMessages] = useState<Record<string, Message[]>>(() => groupMessages(seedMessages));
  const [people, setPeople] = useState<Record<string, Person>>(() =>
    Object.fromEntries(seedPeople.map((p) => [p.id, p])),
  );
  const [liveMode, setLiveMode] = useState<LiveTransport['mode']>('off');
  const [banner, setBanner] = useState<Banner>(null);

  const active = useRef<string | null>(null);
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const peopleRef = useRef(people);
  peopleRef.current = people;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const appState = useRef(AppState.currentState);
  const sim = useRef<SimulatedNetwork | null>(null);
  const live = useRef<LiveTransport | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- load / save -------------------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const s = JSON.parse(raw);
          if (s.profile) setProfile(s.profile);
          if (s.settings) setSettings({ ...defaultSettings, ...s.settings });
          if (s.chats) setChats(s.chats.map((c: Chat) => ({ ...c, typing: [] })));
          if (s.messages) {
            // The lobby only keeps the last day, and never old test pings, so a returning visitor sees a tidy room.
            const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
            const lobby = (s.messages[LIVE_CHAT_ID] || []).filter(
              (m: Message) => m.createdAt > dayAgo && !isTestChatter(m.text),
            );
            setMessages({ ...s.messages, [LIVE_CHAT_ID]: lobby });
          }
          if (s.people) setPeople((p) => ({ ...p, ...s.people }));
        }
      } catch {
        /* start fresh */
      }
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      // keep the live lobby light: drop inline image data from storage
      const slim = { ...messages, [LIVE_CHAT_ID]: (messages[LIVE_CHAT_ID] || []).slice(-100) };
      AsyncStorage.setItem(KEY, JSON.stringify({ profile, settings, chats, messages: slim, people })).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [hydrated, profile, settings, chats, messages, people]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => (appState.current = s));
    return () => sub.remove();
  }, []);

  // ---- incoming events ---------------------------------------------------
  const showBanner = useCallback((b: NonNullable<Banner>) => {
    setBanner(b);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 3800);
  }, []);

  const handle = useCallback(
    (e: NetEvent) => {
      switch (e.type) {
        case 'message': {
          const msg = e.message;
          const viewing = active.current === msg.chatId && appState.current === 'active';
          setMessages((all) => {
            const list = all[msg.chatId] || [];
            if (list.some((x) => x.id === msg.id)) return all;
            return { ...all, [msg.chatId]: [...list, viewing ? { ...msg, status: 'read' } : msg] };
          });
          setChats((cs) =>
            cs.map((c) =>
              c.id === msg.chatId
                ? { ...c, unread: viewing ? 0 : c.unread + 1, typing: c.typing.filter((t) => t !== msg.senderId) }
                : c,
            ),
          );
          if (viewing && msg.chatId === LIVE_CHAT_ID && settingsRef.current.readReceipts) live.current?.read([msg.id]);
          const chat = chatsRef.current.find((c) => c.id === msg.chatId);
          if (!viewing && chat && !chat.muted && settingsRef.current.notifications) {
            const sender = peopleRef.current[msg.senderId]?.name || 'Someone';
            const title = chat.isGroup ? `${sender} · ${chat.title}` : sender;
            const body = msg.imageUri ? '📷 Photo' : msg.text || '';
            if (appState.current === 'active')
              showBanner({
                chatId: chat.id,
                title,
                body,
                gradient: peopleRef.current[msg.senderId]?.gradient ?? chat.gradient,
              });
            else notifyMessage(title, body, chat.id);
          }
          return;
        }
        case 'status':
          setMessages((all) => {
            const list = all[e.chatId];
            if (!list) return all;
            return {
              ...all,
              [e.chatId]: list.map((x) =>
                x.id === e.messageId && rank[e.status] > rank[x.status] ? { ...x, status: e.status } : x,
              ),
            };
          });
          return;
        case 'typing':
          setChats((cs) =>
            cs.map((c) => {
              if (c.id !== e.chatId) return c;
              const has = c.typing.includes(e.userId);
              if (e.typing === has) return c;
              return { ...c, typing: e.typing ? [...c.typing, e.userId] : c.typing.filter((t) => t !== e.userId) };
            }),
          );
          return;
        case 'presence':
          setPeople((ps) => {
            const prev = ps[e.userId];
            const next: Person = {
              id: e.userId,
              name: e.name || prev?.name || 'Guest',
              gradient: e.gradient ?? prev?.gradient ?? 0,
              bio: prev?.bio,
              online: e.online,
              lastSeen: e.online ? undefined : Date.now(),
            };
            return { ...ps, [e.userId]: next };
          });
          if (
            e.userId !== ME &&
            chatsRef.current.find((c) => c.id === LIVE_CHAT_ID && !c.memberIds.includes(e.userId)) &&
            !seedPeople.some((p) => p.id === e.userId)
          ) {
            setChats((cs) =>
              cs.map((c) => (c.id === LIVE_CHAT_ID ? { ...c, memberIds: [...c.memberIds, e.userId] } : c)),
            );
          }
          return;
        case 'reaction':
          setMessages((all) => {
            const list = all[e.chatId];
            if (!list) return all;
            return {
              ...all,
              [e.chatId]: list.map((x) => {
                if (x.id !== e.messageId) return x;
                const r = { ...(x.reactions || {}) };
                if (e.emoji) r[e.userId] = e.emoji;
                else delete r[e.userId];
                return { ...x, reactions: r };
              }),
            };
          });
      }
    },
    [showBanner],
  );

  // ---- transports ----------------------------------------------------------
  useEffect(() => {
    if (!hydrated || !profile) return;
    setupNotifications();
    const s = new SimulatedNetwork(
      handle,
      (id) => chatsRef.current.find((c) => c.id === id),
      () => settingsRef.current.readReceipts,
    );
    s.start();
    sim.current = s;
    return () => s.stop();
  }, [hydrated, profile?.id, handle]);

  useEffect(() => {
    if (!hydrated || !profile) return;
    const t = new LiveTransport(handle, liveIdentity(profile), settings.liveServerUrl.trim(), setLiveMode);
    t.start();
    live.current = t;
    return () => t.stop();
  }, [hydrated, profile?.id, profile?.name, profile?.gradient, settings.liveServerUrl, handle]);

  // ---- actions -------------------------------------------------------------
  const setActiveChat = useCallback((id: string | null) => {
    active.current = id;
    if (!id) return;
    setChats((cs) => cs.map((c) => (c.id === id && c.unread ? { ...c, unread: 0 } : c)));
    setMessages((all) => {
      const list = all[id];
      if (!list) return all;
      const unreadIds = list.filter((x) => x.senderId !== ME && x.status !== 'read').map((x) => x.id);
      if (!unreadIds.length) return all;
      if (id === LIVE_CHAT_ID && settingsRef.current.readReceipts) live.current?.read(unreadIds);
      return { ...all, [id]: list.map((x) => (x.senderId !== ME ? { ...x, status: 'read' as const } : x)) };
    });
  }, []);

  const send: Store['send'] = useCallback(
    (chatId, input) => {
      const msg: Message = {
        id: uid('m'),
        chatId,
        senderId: ME,
        text: input.text?.trim() || undefined,
        imageUri: input.imageUri,
        createdAt: Date.now(),
        status: 'sending',
      };
      if (!msg.text && !msg.imageUri) return;
      setMessages((all) => ({ ...all, [chatId]: [...(all[chatId] || []), msg] }));
      if (chatId === LIVE_CHAT_ID) {
        // over the wire we need the bytes, not a device-local file path
        live.current?.send({
          ...msg,
          senderId: profile ? liveIdentity(profile).id : ME,
          imageUri: input.imageData || undefined,
        });
      } else sim.current?.send(msg);
    },
    [profile?.id],
  );

  const setTyping = useCallback((chatId: string, typing: boolean) => {
    if (chatId === LIVE_CHAT_ID) live.current?.typing(typing);
  }, []);

  const react = useCallback((chatId: string, messageId: string, emoji: string) => {
    let next: string | null = emoji;
    setMessages((all) => ({
      ...all,
      [chatId]: (all[chatId] || []).map((x) => {
        if (x.id !== messageId) return x;
        const r = { ...(x.reactions || {}) };
        if (r[ME] === emoji) {
          delete r[ME];
          next = null;
        } else r[ME] = emoji;
        return { ...x, reactions: r };
      }),
    }));
    if (chatId === LIVE_CHAT_ID) setTimeout(() => live.current?.react(messageId, next), 0);
  }, []);

  const deleteMessage = useCallback((chatId: string, messageId: string) => {
    setMessages((all) => ({ ...all, [chatId]: (all[chatId] || []).filter((x) => x.id !== messageId) }));
  }, []);

  const togglePin = useCallback(
    (id: string) => setChats((cs) => cs.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))),
    [],
  );
  const toggleMute = useCallback(
    (id: string) => setChats((cs) => cs.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c))),
    [],
  );

  const startChat = useCallback((personIds: string[], title?: string) => {
    if (personIds.length === 1) {
      const existing = chatsRef.current.find((c) => !c.isGroup && c.memberIds[0] === personIds[0]);
      if (existing) return existing.id;
      const p = peopleRef.current[personIds[0]];
      const chat: Chat = {
        id: `c-${personIds[0]}`,
        title: p?.name || 'Chat',
        memberIds: personIds,
        gradient: p?.gradient ?? 0,
        unread: 0,
        typing: [],
      };
      setChats((cs) => [chat, ...cs]);
      return chat.id;
    }
    const chat: Chat = {
      id: uid('g'),
      title: title?.trim() || personIds.map((id) => peopleRef.current[id]?.name.split(' ')[0]).join(', '),
      memberIds: personIds,
      isGroup: true,
      gradient: Math.floor(Math.random() * 6),
      unread: 0,
      typing: [],
    };
    setChats((cs) => [chat, ...cs]);
    return chat.id;
  }, []);

  const createProfile = useCallback((name: string, gradient: number, bio = 'Hey there! I am using Huddle.') => {
    setProfile({ id: uid('u'), name: name.trim(), gradient, bio });
  }, []);
  const updateProfile = useCallback((p: Partial<Profile>) => setProfile((cur) => (cur ? { ...cur, ...p } : cur)), []);
  const updateSettings = useCallback((s: Partial<Settings>) => setSettings((cur) => ({ ...cur, ...s })), []);

  const reset = useCallback(async () => {
    await AsyncStorage.removeItem(KEY);
    setProfile(null);
    setSettings(defaultSettings);
    setChats(seedChats);
    setMessages(groupMessages(seedMessages));
    setPeople(Object.fromEntries(seedPeople.map((p) => [p.id, p])));
  }, []);

  const value = useMemo<Store>(
    () => ({
      hydrated,
      profile,
      settings,
      chats,
      messages,
      people,
      liveMode,
      banner,
      dismissBanner: () => setBanner(null),
      setActiveChat,
      createProfile,
      updateProfile,
      updateSettings,
      send,
      setTyping,
      react,
      deleteMessage,
      togglePin,
      toggleMute,
      startChat,
      reset,
    }),
    [
      hydrated,
      profile,
      settings,
      chats,
      messages,
      people,
      liveMode,
      banner,
      setActiveChat,
      createProfile,
      updateProfile,
      updateSettings,
      send,
      setTyping,
      react,
      deleteMessage,
      togglePin,
      toggleMute,
      startChat,
      reset,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChat() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useChat outside ChatProvider');
  return v;
}
