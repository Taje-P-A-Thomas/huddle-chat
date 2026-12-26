import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { initials } from '../lib/format';
import { colors, gradients } from '../lib/theme';

export function Avatar({
  name,
  gradient,
  size = 48,
  online,
  ring,
}: {
  name: string;
  gradient: number;
  size?: number;
  online?: boolean;
  ring?: boolean;
}) {
  const g = gradients[gradient % gradients.length];
  return (
    <View style={{ width: size, height: size }}>
      <LinearGradient
        colors={g}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, ring && styles.ring]}
      >
        <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initials(name)}</Text>
      </LinearGradient>
      {online !== undefined && (
        <View
          style={[
            styles.dot,
            {
              width: size * 0.28,
              height: size * 0.28,
              borderRadius: size,
              backgroundColor: online ? colors.success : colors.textMuted,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: colors.bg },
  text: { color: '#fff', fontWeight: '800', letterSpacing: 0.5 },
  dot: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2.5, borderColor: colors.bg },
});
