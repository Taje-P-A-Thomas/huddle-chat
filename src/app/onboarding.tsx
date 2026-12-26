import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../components/Avatar';
import { useChat } from '../lib/store';
import { colors, gradients } from '../lib/theme';
import { Image as RNImage } from 'react-native';

export default function Onboarding() {
  const { createProfile } = useChat();
  const router = useRouter();
  const [name, setName] = useState('');
  const [g, setG] = useState(0);
  const ok = name.trim().length >= 2;

  return (
    <LinearGradient colors={['#1A1035', colors.bg, colors.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
          <View style={styles.logo}>
            <RNImage
              source={require('../../assets/logo.png')}
              style={styles.logoMark}
              accessibilityLabel="Huddle logo"
            />
            <Text style={styles.brand}>Huddle</Text>
            <Text style={styles.tag}>Fast, private chats with the people who matter.</Text>
          </View>

          <View style={styles.card}>
            <View style={{ alignItems: 'center', marginBottom: 18 }}>
              <Avatar name={name || 'You'} gradient={g} size={88} />
            </View>
            <Text style={styles.label}>Your name</Text>
            <TextInput
              accessibilityLabel="Your name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Alex Morgan"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              autoFocus
              maxLength={30}
              returnKeyType="done"
              onSubmitEditing={() => ok && go()}
            />
            <Text style={[styles.label, { marginTop: 18 }]}>Pick a colour</Text>
            <View style={styles.swatches}>
              {gradients.map((c, i) => (
                <Pressable key={i} onPress={() => setG(i)} style={[styles.swatchWrap, g === i && styles.swatchOn]}>
                  <LinearGradient colors={c} style={styles.swatch} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            disabled={!ok}
            onPress={go}
            style={({ pressed }) => [{ opacity: ok ? (pressed ? 0.85 : 1) : 0.4 }]}
          >
            <LinearGradient colors={gradients[0]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
              <Text style={styles.ctaText}>Start chatting</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </LinearGradient>
          </Pressable>
          <Text style={styles.note}>Concept app by Taje Thomas · sample contacts, no sign-up</Text>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );

  function go() {
    createProfile(name, g);
    router.replace('/(tabs)');
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 24, justifyContent: 'center', maxWidth: 520, width: '100%', alignSelf: 'center' },
  logo: { alignItems: 'center', marginBottom: 28 },
  logoMark: { width: 72, height: 72, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  brand: { color: colors.text, fontSize: 36, fontWeight: '900', marginTop: 14, letterSpacing: -0.5 },
  tag: { color: colors.textDim, fontSize: 15, marginTop: 6, textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 32, padding: 22, borderWidth: 1, borderColor: colors.border },
  label: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  input: {
    backgroundColor: colors.surface2,
    color: colors.text,
    fontSize: 17,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  swatchWrap: { padding: 3, borderRadius: 34, borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.text },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  cta: {
    marginTop: 24,
    borderRadius: 21,
    paddingVertical: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  note: { color: colors.textMuted, fontSize: 12, textAlign: 'center', marginTop: 16 },
});
