import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { timeLabel } from '../lib/format';
import type { Message, Person } from '../lib/types';
import { colors, gradients } from '../lib/theme';
import { Avatar } from './Avatar';
import { Ticks } from './Ticks';

type Props = {
  msg: Message;
  mine: boolean;
  sender?: Person;
  showName: boolean;
  showAvatar: boolean;
  first: boolean;
  last: boolean;
  onLongPress: (m: Message) => void;
  onOpenImage: (uri: string) => void;
};

export const MessageBubble = memo(function MessageBubble({
  msg,
  mine,
  sender,
  showName,
  showAvatar,
  first,
  last,
  onLongPress,
  onOpenImage,
}: Props) {
  const reactions = Object.values(msg.reactions || {});
  const grouped = reactions.reduce<Record<string, number>>((a, e) => ((a[e] = (a[e] || 0) + 1), a), {});
  const shape = mine
    ? { borderTopRightRadius: first ? 20 : 6, borderBottomRightRadius: last ? 20 : 6 }
    : { borderTopLeftRadius: first ? 20 : 6, borderBottomLeftRadius: last ? 20 : 6 };

  const meta = (
    <View style={styles.meta}>
      <Text style={[styles.time, mine && styles.timeMine]}>{timeLabel(msg.createdAt)}</Text>
      {mine && <Ticks status={msg.status} light size={14} />}
    </View>
  );

  const content = (
    <>
      {msg.imageUri ? (
        <Pressable onPress={() => onOpenImage(msg.imageUri!)} onLongPress={() => onLongPress(msg)}>
          <Image source={{ uri: msg.imageUri }} style={styles.image} contentFit="cover" transition={200} />
        </Pressable>
      ) : null}
      {msg.text ? <Text style={[styles.text, mine && { color: '#fff' }]}>{msg.text}</Text> : null}
      {meta}
    </>
  );

  return (
    <View
      style={[
        styles.row,
        mine ? styles.rowMine : styles.rowTheirs,
        { marginTop: first ? 8 : 2, marginBottom: reactions.length ? 14 : 0 },
      ]}
    >
      {!mine && (
        <View style={{ width: 34, marginRight: 6, justifyContent: 'flex-end' }}>
          {showAvatar && sender ? <Avatar name={sender.name} gradient={sender.gradient} size={30} /> : null}
        </View>
      )}
      <View style={{ maxWidth: '78%' }}>
        {showName && sender && first && (
          <Text style={[styles.name, { color: gradients[sender.gradient % gradients.length][0] }]}>{sender.name}</Text>
        )}
        <Pressable onLongPress={() => onLongPress(msg)} delayLongPress={250}>
          {mine ? (
            <LinearGradient
              colors={['#7C5CFF', '#5B3FE0']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.bubble, shape, msg.imageUri && styles.imgBubble]}
            >
              {content}
            </LinearGradient>
          ) : (
            <View style={[styles.bubble, styles.theirs, shape, msg.imageUri && styles.imgBubble]}>{content}</View>
          )}
        </Pressable>
        {reactions.length > 0 && (
          <View style={[styles.reactions, mine ? { right: 8 } : { left: 8 }]}>
            {Object.entries(grouped).map(([e, n]) => (
              <Text key={e} style={styles.reaction}>
                {e}
                {n > 1 ? ` ${n}` : ''}
              </Text>
            ))}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: 12 },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubble: { borderRadius: 23, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 7 },
  imgBubble: { padding: 4, paddingBottom: 6 },
  theirs: { backgroundColor: colors.surface2 },
  text: { color: colors.text, fontSize: 16, lineHeight: 22 },
  name: { fontSize: 12, fontWeight: '700', marginLeft: 12, marginBottom: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4, marginTop: 2, marginRight: 2 },
  time: { fontSize: 11, color: colors.textMuted },
  timeMine: { color: 'rgba(255,255,255,0.7)' },
  image: { width: 230, height: 230, borderRadius: 18 },
  reactions: {
    position: 'absolute',
    bottom: -14,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  reaction: { fontSize: 13, color: colors.text },
});
