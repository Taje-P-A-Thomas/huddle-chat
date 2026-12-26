import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { people as seedPeople } from '../lib/seed';
import { useChat } from '../lib/store';
import { colors, gradients } from '../lib/theme';

export default function NewChat() {
  const { startChat } = useChat();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const create = () => {
    const id = startChat(picked, title);
    router.dismiss();
    router.push(`/chat/${id}`);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>{picked.length > 1 ? 'New group' : 'New chat'}</Text>
        <View style={{ width: 56 }} />
      </View>
      {picked.length > 1 && (
        <TextInput
          accessibilityLabel="Group name (optional)"
          value={title}
          onChangeText={setTitle}
          placeholder="Group name (optional)"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
      )}
      <FlatList
        data={seedPeople}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          return (
            <Pressable style={styles.row} onPress={() => toggle(item.id)}>
              <Avatar name={item.name} gradient={item.gradient} size={46} />
              <Text style={styles.name}>{item.name}</Text>
              <Ionicons
                name={on ? 'checkmark-circle' : 'ellipse-outline'}
                size={26}
                color={on ? colors.accent : colors.textMuted}
              />
            </Pressable>
          );
        }}
      />
      <Pressable disabled={!picked.length} onPress={create} style={{ opacity: picked.length ? 1 : 0.4, margin: 20 }}>
        <LinearGradient colors={gradients[0]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
          <Text style={styles.ctaText}>{picked.length > 1 ? `Create group (${picked.length})` : 'Start chat'}</Text>
        </LinearGradient>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  cancel: { color: colors.accent2, fontSize: 16, width: 56 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 16,
    padding: 14,
    fontSize: 15,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, gap: 14 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600', flex: 1 },
  cta: { borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
