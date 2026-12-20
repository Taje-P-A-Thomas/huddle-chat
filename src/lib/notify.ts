import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let ready = false;

export async function setupNotifications() {
  if (Platform.OS === 'web') return false;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('messages', {
        name: 'Messages',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#7C5CFF',
      });
    }
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    ready = granted;
    return granted;
  } catch {
    return false;
  }
}

/** Local notification for an incoming message (works in Expo Go and builds). */
export async function notifyMessage(title: string, body: string, chatId: string) {
  if (!ready || Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { chatId }, sound: true },
      trigger: Platform.OS === 'android' ? { channelId: 'messages' } : null,
    });
  } catch {
    /* notifications are best-effort */
  }
}
