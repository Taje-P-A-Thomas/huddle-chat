import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { MessageBubble } from '../../components/MessageBubble';
import { TypingDots } from '../../components/TypingDots';
import { dayLabel, lastSeenLabel } from '../../lib/format';
import { LIVE_CHAT_ID, ME } from '../../lib/seed';
import { useChat } from '../../lib/store';
import { colors, gradients } from '../../lib/theme';
import type { Message } from '../../lib/types';

type Row = { kind: 'msg'; msg: Message; first: boolean; last: boolean } | { kind: 'day'; id: string; label: string };
const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {};
const EMOJI = ['❤️', '😂', '👍', '🔥', '😮', '😢'];

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    chats,
    messages,
    people,
    profile,
    send,
    setActiveChat,
    setTyping,
    react,
    deleteMessage,
    toggleMute,
    liveMode,
  } = useChat();
  const chat = chats.find((c) => c.id === id);
  const list = messages[id] || [];
  const [text, setText] = useState('');
  const [menuFor, setMenuFor] = useState<Message | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const amTyping = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setActiveChat(id);
      return () => setActiveChat(null);
    }, [id, setActiveChat]),
  );

  // mark new incoming messages read while the chat is open
  const unreadCount = list.filter((m) => m.senderId !== ME && m.status !== 'read').length;
  if (unreadCount) setTimeout(() => setActiveChat(id), 0);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    let lastDay = '';
    list.forEach((m, i) => {
      const day = new Date(m.createdAt).toDateString();
      if (day !== lastDay) {
        out.push({ kind: 'day', id: 'd' + day, label: dayLabel(m.createdAt) });
        lastDay = day;
      }
      const prev = list[i - 1];
      const next = list[i + 1];
      const close = (a?: Message, b?: Message) =>
        !!a &&
        !!b &&
        a.senderId === b.senderId &&
        Math.abs(a.createdAt - b.createdAt) < 5 * 60000 &&
        new Date(a.createdAt).toDateString() === new Date(b.createdAt).toDateString();
      out.push({ kind: 'msg', msg: m, first: !close(prev, m), last: !close(m, next) });
    });
    return out.reverse();
  }, [list]);

  if (!chat || !profile) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.textDim }}>Chat not found</Text>
        <Pressable onPress={() => router.replace('/(tabs)')}>
          <Text style={{ color: colors.accent2, marginTop: 12 }}>Back to chats</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const direct = !chat.isGroup ? people[chat.memberIds[0]] : undefined;
  const typers = chat.typing.map((t) => people[t]?.name.split(' ')[0]).filter(Boolean);
  let status = '';
  if (typers.length)
    status = chat.isGroup ? `${typers.join(', ')} ${typers.length > 1 ? 'are' : 'is'} typing…` : 'typing…';
  else if (direct) status = direct.online ? 'online' : lastSeenLabel(direct.lastSeen);
  else if (chat.isLive) {
    const online = chat.memberIds.filter((m) => people[m]?.online).length;
    status =
      liveMode === 'off'
        ? 'connecting…'
        : `${online + 1} here now · ${liveMode === 'server' ? 'your relay' : liveMode === 'cloud' ? 'live' : 'this browser only'}`;
  } else status = chat.memberIds.map((m) => people[m]?.name.split(' ')[0]).join(', ') + ', you';

  const onChange = (t: string) => {
    setText(t);
    if (!amTyping.current && t) {
      amTyping.current = true;
      setTyping(chat.id, true);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      amTyping.current = false;
      setTyping(chat.id, false);
    }, 1500);
  };

  const submit = () => {
    if (!text.trim()) return;
    send(chat.id, { text });
    setText('');
    amTyping.current = false;
    setTyping(chat.id, false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const pickImage = async (camera: boolean) => {
    setAttachOpen(false);
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      quality: 0.6,
      base64: chat.id === LIVE_CHAT_ID,
      allowsEditing: Platform.OS !== 'web',
    };
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      const data = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : undefined;
      send(chat.id, { imageUri: data && Platform.OS === 'web' ? data : a.uri, imageData: data });
    } catch {
      /* user cancelled or no camera */
    }
  };

  const onLongPress = (m: Message) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setMenuFor(m);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={['#16122B', colors.bg]} style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={12}
          style={{ padding: 4 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </Pressable>
        <Avatar name={chat.title} gradient={chat.gradient} size={42} online={direct ? !!direct.online : undefined} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.hTitle} numberOfLines={1}>
            {chat.title}
          </Text>
          <Text
            style={[styles.hStatus, (typers.length > 0 || direct?.online) && { color: colors.accent2 }]}
            numberOfLines={1}
          >
            {status}
          </Text>
        </View>
        <Pressable
          onPress={() => toggleMute(chat.id)}
          hitSlop={10}
          style={{ padding: 6 }}
          accessibilityLabel={chat.muted ? 'Unmute' : 'Mute'}
        >
          <Ionicons
            name={chat.muted ? 'notifications-off' : 'notifications-outline'}
            size={22}
            color={colors.textDim}
          />
        </Pressable>
      </LinearGradient>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          inverted
          data={rows}
          keyExtractor={(r) => (r.kind === 'day' ? r.id : r.msg.id)}
          contentContainerStyle={{ paddingVertical: 12 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            typers.length ? (
              <View style={styles.typingRow}>
                <View style={styles.typingBubble}>
                  <TypingDots />
                </View>
              </View>
            ) : undefined
          }
          ListFooterComponent={
            chat.isLive ? (
              <View style={styles.liveNote}>
                <Ionicons name="radio-outline" size={18} color={colors.success} />
                <Text style={styles.liveNoteText}>
                  Live Lobby is a real-time room. Open Huddle on another phone or browser tab and you'll see each
                  other's messages, typing and read receipts instantly.
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) =>
            item.kind === 'day' ? (
              <View style={styles.day}>
                <Text style={styles.dayText}>{item.label}</Text>
              </View>
            ) : (
              <MessageBubble
                msg={item.msg}
                mine={item.msg.senderId === ME}
                sender={people[item.msg.senderId]}
                showName={!!chat.isGroup}
                showAvatar={item.last}
                first={item.first}
                last={item.last}
                onLongPress={onLongPress}
                onOpenImage={setViewer}
              />
            )
          }
        />

        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Pressable onPress={() => setAttachOpen(true)} style={styles.iconBtn} accessibilityLabel="Attach photo">
            <Ionicons name="add" size={26} color={colors.text} />
          </Pressable>
          <TextInput
            accessibilityLabel="Message"
            value={text}
            onChangeText={onChange}
            placeholder="Message"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            multiline={Platform.OS !== 'web'}
            onSubmitEditing={Platform.OS === 'web' ? submit : undefined}
            submitBehavior={Platform.OS === 'web' ? 'submit' : undefined}
          />
          {text.trim() ? (
            <Pressable onPress={submit} accessibilityLabel="Send">
              <LinearGradient colors={gradients[0]} style={styles.send} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Ionicons name="arrow-up" size={22} color="#fff" />
              </LinearGradient>
            </Pressable>
          ) : (
            <Pressable onPress={() => pickImage(true)} style={styles.iconBtn} accessibilityLabel="Camera">
              <Ionicons name="camera-outline" size={24} color={colors.text} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* reactions + actions */}
      <Modal visible={!!menuFor} transparent animationType="fade" onRequestClose={() => setMenuFor(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuFor(null)}>
          <View style={styles.sheet}>
            <View style={styles.emojiRow}>
              {EMOJI.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => {
                    if (menuFor) react(chat.id, menuFor.id, e);
                    setMenuFor(null);
                  }}
                  style={[styles.emojiBtn, menuFor?.reactions?.[ME] === e && { backgroundColor: colors.surface2 }]}
                >
                  <Text style={{ fontSize: 28 }}>{e}</Text>
                </Pressable>
              ))}
            </View>
            {menuFor?.text ? (
              <SheetItem
                icon="copy-outline"
                label="Copy text"
                onPress={() => {
                  Clipboard.setStringAsync(menuFor.text!);
                  setMenuFor(null);
                }}
              />
            ) : undefined}
            {menuFor?.senderId === ME ? (
              <SheetItem
                icon="trash-outline"
                label="Delete for me"
                danger
                onPress={() => {
                  deleteMessage(chat.id, menuFor.id);
                  setMenuFor(null);
                }}
              />
            ) : undefined}
          </View>
        </Pressable>
      </Modal>

      {/* attach */}
      <Modal visible={attachOpen} transparent animationType="slide" onRequestClose={() => setAttachOpen(false)}>
        <Pressable style={[styles.backdrop, { justifyContent: 'flex-end' }]} onPress={() => setAttachOpen(false)}>
          <View style={[styles.sheet, { marginBottom: insets.bottom + 12 }]}>
            <SheetItem icon="images-outline" label="Photo library" onPress={() => pickImage(false)} />
            {Platform.OS !== 'web' && (
              <SheetItem icon="camera-outline" label="Take a photo" onPress={() => pickImage(true)} />
            )}
          </View>
        </Pressable>
      </Modal>

      {/* image viewer */}
      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(null)}>
          {viewer ? (
            <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" />
          ) : null}
          <Text style={{ color: colors.textDim, marginTop: 12 }}>Tap to close</Text>
        </Pressable>
      </Modal>
    </View>
  );
}

function SheetItem({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.sheetItem, pressed && { backgroundColor: colors.surface2 }]}
    >
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.sheetText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  hTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  hStatus: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  day: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginVertical: 12,
  },
  dayText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  typingRow: { paddingHorizontal: 52, paddingTop: 6 },
  typingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface2,
    borderRadius: 21,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  liveNote: {
    flexDirection: 'row',
    gap: 10,
    margin: 16,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(52,211,153,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.25)',
  },
  liveNoteText: { color: colors.textDim, fontSize: 13, lineHeight: 19, flex: 1 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingTop: 8,
    gap: 8,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    color: colors.text,
    fontSize: 16,
    ...webNoOutline,
  },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: 10,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 6 },
  emojiBtn: { padding: 6, borderRadius: 16 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16 },
  sheetText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
});
