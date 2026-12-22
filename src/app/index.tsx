import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useChat } from '../lib/store';
import { colors } from '../lib/theme';

export default function Index() {
  const { hydrated, profile } = useChat();
  if (!hydrated)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} />
      </View>
    );
  return <Redirect href={profile ? '/(tabs)' : '/onboarding'} />;
}
