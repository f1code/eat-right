import { dayMonth, weekdayName } from '../domain/dates';

// Names stay English like the rest of the app; the phone's language only sets the order.
function monthFirst() {
  const parts = new Intl.DateTimeFormat(navigator.language, { month: 'numeric', day: 'numeric' }).formatToParts().map((p) => p.type);
  return parts.indexOf('month') < parts.indexOf('day');
}
const comma = () => (monthFirst() ? ',' : '');

export const shortDate = (iso: string) => dayMonth(iso, monthFirst());
export const dateWithWeekday = (iso: string) => `${weekdayName(iso)}${comma()} ${shortDate(iso)}`;
export const dateWithYear = (iso: string) => `${shortDate(iso)}${comma()} ${iso.slice(0, 4)}`;
