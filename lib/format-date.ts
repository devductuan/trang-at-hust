/**
 * Vietnamese calendar date, e.g. "20 tháng 12, 2026". The timezone is fixed to Vietnam so
 * the server render (UTC on the host) and the visitor's browser agree on the day,
 * avoiding hydration mismatches. Returns "" for a missing or invalid timestamp.
 */
const viDate = new Intl.DateTimeFormat("vi-VN", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatViDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const part = (type: Intl.DateTimeFormatPartTypes) => viDate.formatToParts(d).find((p) => p.type === type)?.value;
  return `${part("day")} tháng ${part("month")}, ${part("year")}`;
}
