export function timeLabel(ts: number) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

export function listLabel(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const days = Math.floor((startOf(now) - startOf(d)) / 86400000);
  if (days === 0) return timeLabel(ts);
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function dayLabel(ts: number) {
  const days = Math.floor((startOf(new Date()) - startOf(new Date(ts))) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(ts).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export function lastSeenLabel(ts?: number) {
  if (!ts) return 'offline';
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'last seen just now';
  if (mins < 60) return `last seen ${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `last seen ${hrs}h ago`;
  return `last seen ${listLabel(ts)}`;
}

const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
