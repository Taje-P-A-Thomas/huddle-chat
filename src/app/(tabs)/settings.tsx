import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { useChat } from '../../lib/store';
import { colors, gradients } from '../../lib/theme';

export default function SettingsScreen() {
  const { profile, settings, updateSettings, updateProfile, reset, liveMode } = useChat();
  const router = useRouter();
  const [url, setUrl] = useState(settings.liveServerUrl);
  const [bio, setBio] = useState(profile?.bio || '');
  if (!profile) return null;

  const confirmReset = () => {
    const go = async () => {
      await reset();
      router.replace('/onboarding');
    };
    if (Platform.OS === 'web') {
      if (confirm('Reset all chats and your profile?')) go();
      return;
    }
    Alert.alert('Reset Huddle?', 'This clears your profile and all chats on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: go },
    ]);
  };

  const liveLabel =
    liveMode === 'server'
      ? 'Connected to your relay server'
      : liveMode === 'cloud'
        ? 'Live on any phone or browser'
        : liveMode === 'tabs'
          ? 'Live between tabs (cloud relay unreachable)'
          : 'Not connected, retrying';

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={styles.h1}>Settings</Text>
        <View style={styles.profile}>
          <Avatar name={profile.name} gradient={profile.gradient} size={72} />
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={styles.name}>{profile.name}</Text>
            <TextInput
              accessibilityLabel="Your status"
              value={bio}
              onChangeText={setBio}
              onBlur={() => updateProfile({ bio })}
              style={styles.bio}
              placeholder="Add a status"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>
        <View style={styles.swatches}>
          {gradients.map((_, i) => (
            <Pressable
              key={i}
              onPress={() => updateProfile({ gradient: i })}
              style={[styles.swatch, profile.gradient === i && { borderColor: colors.text }]}
            >
              <Avatar name={profile.name} gradient={i} size={30} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Privacy & alerts</Text>
        <View style={styles.card}>
          <Row
            icon="notifications-outline"
            label="Message notifications"
            hint="Banners in the app, system alerts in the background"
          >
            <Switch
              accessibilityLabel="Notifications"
              value={settings.notifications}
              onValueChange={(v) => updateSettings({ notifications: v })}
              trackColor={{ true: colors.accent, false: colors.surface2 }}
              thumbColor="#fff"
            />
          </Row>
          <View style={styles.sep} />
          <Row icon="checkmark-done-outline" label="Read receipts" hint="Others see blue ticks when you read">
            <Switch
              accessibilityLabel="Read receipts"
              value={settings.readReceipts}
              onValueChange={(v) => updateSettings({ readReceipts: v })}
              trackColor={{ true: colors.accent, false: colors.surface2 }}
              thumbColor="#fff"
            />
          </Row>
        </View>

        <Text style={styles.section}>Live Lobby</Text>
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <View style={[styles.dot, { backgroundColor: liveMode === 'off' ? colors.textMuted : colors.success }]} />
            <Text style={{ color: colors.text, fontWeight: '600' }}>{liveLabel}</Text>
          </View>
          <Text style={styles.hint}>
            The Live Lobby works out of the box: anyone who opens Huddle on a phone or in a browser joins the same room.
            Messages are text only and clear after two hours. Optional: run your own relay from /server and enter its
            address here (for example ws://192.168.1.20:8787).
          </Text>
          <TextInput
            accessibilityLabel="Live server address"
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Optional: ws://your-computer:8787"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <Pressable style={styles.btn} onPress={() => updateSettings({ liveServerUrl: url.trim() })}>
            <Text style={styles.btnText}>Save & reconnect</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <Text style={styles.hint}>
            Huddle is a concept app by Taje Thomas, built with React Native and Expo for Android, iPhone and web.
            Contacts and replies are simulated; the Live Lobby is real.
          </Text>
        </View>

        <Pressable
          onPress={confirmReset}
          style={[styles.btn, { backgroundColor: 'rgba(248,113,113,0.12)', marginTop: 20 }]}
        >
          <Text style={[styles.btnText, { color: colors.danger }]}>Reset app</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  icon,
  label,
  hint,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Ionicons name={icon} size={22} color={colors.accent2} />
      <View style={{ flex: 1, marginHorizontal: 12 }}>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{label}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{hint}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: colors.text, fontSize: 32, fontWeight: '900', marginBottom: 18, letterSpacing: -0.5 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 25,
  },
  name: { color: colors.text, fontSize: 20, fontWeight: '800' },
  bio: { color: colors.textDim, fontSize: 14, marginTop: 4, padding: 0 },
  swatches: { flexDirection: 'row', gap: 10, marginTop: 12, justifyContent: 'center' },
  swatch: { padding: 2, borderRadius: 23, borderWidth: 2, borderColor: 'transparent' },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 4,
  },
  card: { backgroundColor: colors.surface, borderRadius: 23, padding: 16 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 14 },
  hint: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  input: {
    backgroundColor: colors.surface2,
    color: colors.text,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    fontSize: 15,
  },
  btn: { backgroundColor: colors.surface2, borderRadius: 16, paddingVertical: 13, alignItems: 'center', marginTop: 12 },
  btnText: { color: colors.text, fontWeight: '700', fontSize: 15 },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
