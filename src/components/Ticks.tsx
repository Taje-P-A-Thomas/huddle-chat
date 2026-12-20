import { Ionicons } from '@expo/vector-icons';
import type { MessageStatus } from '../lib/types';
import { colors } from '../lib/theme';

export function Ticks({ status, size = 15, light }: { status: MessageStatus; size?: number; light?: boolean }) {
  const base = light ? 'rgba(255,255,255,0.7)' : colors.textMuted;
  if (status === 'sending') return <Ionicons name="time-outline" size={size - 2} color={base} />;
  if (status === 'sent') return <Ionicons name="checkmark" size={size} color={base} />;
  return <Ionicons name="checkmark-done" size={size} color={status === 'read' ? colors.accent2 : base} />;
}
