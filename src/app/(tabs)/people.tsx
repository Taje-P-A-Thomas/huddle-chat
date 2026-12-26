import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { lastSeenLabel } from '../../lib/format';
import { ME } from '../../lib/seed';
import { useChat } from '../../lib/store';
import { colors } from '../../lib/theme';

export default function People() {
  const { people, startChat } = useChat();
  const router = useRouter();
  const list = Object.values(people)
    .filter((p) => p.id !== ME)
    .sort((a, b) => Number(!!b.online) - Number(!!a.online) || a.name.localeCompare(b.name));
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <Text style={styles.h1}>People</Text>
      <Text style={styles.sub}>{list.filter((p) => p.online).length} online now</Text>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
            onPress={() => router.push(`/chat/${startChat([item.id])}`)}
          >
            <Avatar name={item.name} gradient={item.gradient} size={50} online={!!item.online} />
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.bio} numberOfLines={1}>
                {item.online ? item.bio || 'online' : lastSeenLabel(item.lastSeen)}
              </Text>
            </View>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.accent2} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  h1: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '900',
    paddingHorizontal: 20,
    paddingTop: 12,
    letterSpacing: -0.5,
  },
  sub: { color: colors.textDim, paddingHorizontal: 20, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  bio: { color: colors.textDim, fontSize: 13, marginTop: 2 },
});
