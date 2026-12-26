import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { Ticks } from '../../components/Ticks';
import { TypingDots } from '../../components/TypingDots';
import { listLabel } from '../../lib/format';
import { LIVE_CHAT_ID, ME } from '../../lib/seed';
import { useChat } from '../../lib/store';
import { colors, gradients } from '../../lib/theme';
import type { Chat } from '../../lib/types';
import { FadeIn } from '../../components/Motion';

export default function ChatList() {
  const { chats, messages, people, profile, togglePin, liveMode } = useChat();
  const router = useRouter();
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const withLast = chats.map((c) => {
      const list = messages[c.id] || [];
      return { chat: c, last: list[list.length - 1] };
    });
    const filtered = q.trim()
      ? withLast.filter(({ chat, last }) =>
          (chat.title + ' ' + (last?.text || '')).toLowerCase().includes(q.toLowerCase()),
        )
      : withLast;
    return filtered.sort(
      (a, b) =>
        Number(!!b.chat.pinned) - Number(!!a.chat.pinned) || (b.last?.createdAt || 0) - (a.last?.createdAt || 0),
    );
  }, [chats, messages, q]);

  const onlineNow = Object.values(people)
    .filter((p) => p.online && p.id !== ME)
    .slice(0, 8);

  const renderRow = ({
    item,
    index,
  }: {
    index: number;
    item: { chat: Chat; last?: (typeof rows)[number]['last'] };
  }) => {
    const { chat, last } = item;
    const direct = !chat.isGroup ? people[chat.memberIds[0]] : undefined;
    const typing = chat.typing.length > 0;
    const typer = typing ? people[chat.typing[0]]?.name.split(' ')[0] : '';
    const preview = last
      ? last.imageUri
        ? '📷 Photo'
        : last.text
      : chat.isLive
        ? 'Open Huddle on another phone to chat live'
        : 'Say hi 👋';
    const lastSender =
      last && chat.isGroup && last.senderId !== ME ? `${people[last.senderId]?.name.split(' ')[0] ?? 'Guest'}: ` : '';
    return (
      <FadeIn index={index}>
        <Pressable
          onPress={() => router.push(`/chat/${chat.id}`)}
          onLongPress={() => togglePin(chat.id)}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
        >
          <Avatar name={chat.title} gradient={chat.gradient} size={56} online={direct ? !!direct.online : undefined} />
          <View style={styles.rowBody}>
            <View style={styles.rowTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 6 }}>
                <Text style={styles.title} numberOfLines={1}>
                  {chat.title}
                </Text>
                {chat.isLive && (
                  <View style={[styles.livePill, liveMode === 'off' && { backgroundColor: colors.surface2 }]}>
                    <Text style={styles.liveText}>{liveMode === 'off' ? 'OFFLINE' : 'LIVE'}</Text>
                  </View>
                )}
                {chat.pinned && <Ionicons name="pin" size={13} color={colors.textMuted} />}
                {chat.muted && <Ionicons name="volume-mute" size={13} color={colors.textMuted} />}
              </View>
              {last && (
                <Text style={[styles.time, chat.unread > 0 && { color: colors.accent2 }]}>
                  {listLabel(last.createdAt)}
                </Text>
              )}
            </View>
            <View style={styles.rowBottom}>
              {typing ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Text style={styles.typing}>{chat.isGroup ? `${typer} is typing` : 'typing'}</Text>
                  <TypingDots color={colors.accent2} size={5} />
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
                  {last?.senderId === ME && <Ticks status={last.status} size={15} />}
                  <Text style={styles.preview} numberOfLines={1}>
                    {lastSender}
                    {preview}
                  </Text>
                </View>
              )}
              {chat.unread > 0 && (
                <View style={[styles.badge, chat.muted && { backgroundColor: colors.textMuted }]}>
                  <Text style={styles.badgeText}>{chat.unread}</Text>
                </View>
              )}
            </View>
          </View>
        </Pressable>
      </FadeIn>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.hello}>Hi, {profile?.name.split(' ')[0]} 👋</Text>
          <Text style={styles.h1}>Messages</Text>
        </View>
        <Pressable onPress={() => router.push('/new')} accessibilityLabel="New chat">
          <LinearGradient colors={gradients[0]} style={styles.newBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="create-outline" size={22} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          accessibilityLabel="Search chats and messages"
          value={q}
          onChangeText={setQ}
          placeholder="Search chats and messages"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        {q ? (
          <Pressable onPress={() => setQ('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.chat.id}
        renderItem={renderRow}
        ListHeaderComponent={
          !q && onlineNow.length ? (
            <View style={{ marginBottom: 6 }}>
              <Text style={styles.section}>Active now</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={onlineNow}
                keyExtractor={(p) => p.id}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 16 }}
                renderItem={({ item }) => (
                  <Pressable
                    style={{ alignItems: 'center', width: 62 }}
                    onPress={() => {
                      const chat =
                        chats.find((c) => !c.isGroup && c.memberIds[0] === item.id) ||
                        chats.find((c) => c.id === LIVE_CHAT_ID && c.memberIds.includes(item.id));
                      if (chat) router.push(`/chat/${chat.id}`);
                    }}
                  >
                    <Avatar name={item.name} gradient={item.gradient} size={56} online />
                    <Text style={styles.activeName} numberOfLines={1}>
                      {item.name.split(' ')[0]}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          ) : undefined
        }
        ListEmptyComponent={<Text style={styles.empty}>No chats match "{q}"</Text>}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  hello: { color: colors.textDim, fontSize: 15 },
  h1: { color: colors.text, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
  newBtn: { width: 46, height: 46, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    height: 44,
    backgroundColor: colors.surface,
    borderRadius: 16,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    height: '100%',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: 20,
    marginBottom: 10,
  },
  activeName: { color: colors.textDim, fontSize: 12, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  rowBody: {
    flex: 1,
    marginLeft: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: 12,
    paddingTop: 2,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  time: { color: colors.textMuted, fontSize: 12, marginLeft: 8 },
  rowBottom: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  preview: { color: colors.textDim, fontSize: 14, flex: 1 },
  typing: { color: colors.accent2, fontSize: 14, fontStyle: 'italic' },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  livePill: { backgroundColor: 'rgba(52,211,153,0.18)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  liveText: { color: colors.success, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 40 },
});
