// Records what the app asks of expo-notifications without touching a device.
export const AndroidImportance = { DEFAULT: 3, HIGH: 4, MAX: 5 };
export const SchedulableTriggerInputTypes = { DATE: 'date', TIME_INTERVAL: 'timeInterval', DAILY: 'daily' };
export const calls = [];
export const state = { granted: true };
let next = 0;
export const setNotificationHandler = (handler) => calls.push(['setNotificationHandler', handler]);
export const setNotificationChannelAsync = async (...args) => calls.push(['setNotificationChannelAsync', ...args]);
export const getPermissionsAsync = async () => ({ granted: state.granted, canAskAgain: true });
export const requestPermissionsAsync = async () => ({ granted: state.granted, canAskAgain: true });
export const scheduleNotificationAsync = async (request) => {
  calls.push(['scheduleNotificationAsync', request]);
  next += 1;
  return `notification-${next}`;
};
export const cancelScheduledNotificationAsync = async (id) => calls.push(['cancelScheduledNotificationAsync', id]);
