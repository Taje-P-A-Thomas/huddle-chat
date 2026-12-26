import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useChat } from '../lib/store';
import { colors } from '../lib/theme';
import { Avatar } from './Avatar';

export function Banner() {
  const { banner, dismissBanner } = useChat();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const y = useRef(new Animated.Value(-140)).current;

  useEffect(() => {
    if (banner) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
    } else Animated.timing(y, { toValue: -140, duration: 200, useNativeDriver: true }).start();
  }, [banner]);

  if (!banner) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]}
    >
      <Pressable
        style={styles.card}
        onPress={() => {
          dismissBanner();
          router.push(`/chat/${banner.chatId}`);
        }}
      >
        <Avatar name={banner.title} gradient={banner.gradient} size={40} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title} numberOfLines={1}>
            {banner.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {banner.body}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 100, alignItems: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 23,
    backgroundColor: 'rgba(30,30,51,0.97)',
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%',
    maxWidth: 520,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  body: { color: colors.textDim, fontSize: 14, marginTop: 2 },
});
