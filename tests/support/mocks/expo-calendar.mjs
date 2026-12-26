// A pretend device calendar for tests.
export const EntityTypes = { EVENT: 'event', REMINDER: 'reminder' };
export const CalendarAccessLevel = { OWNER: 'owner' };
export const state = { granted: true, events: [] };
export const requestCalendarPermissionsAsync = async () => ({ granted: state.granted });
export const getDefaultCalendarAsync = async () => ({ id: 'default-cal' });
export const getCalendarsAsync = async () => [{ id: 'primary-cal', isPrimary: true, allowsModifications: true }];
export const createCalendarAsync = async () => 'new-cal';
export const createEventAsync = async (calendarId, details) => {
  state.events.push({ calendarId, ...details });
  return `event-${state.events.length}`;
};
export const deleteEventAsync = async (id) => {
  state.events = state.events.filter((_, i) => `event-${i + 1}` !== id);
};
