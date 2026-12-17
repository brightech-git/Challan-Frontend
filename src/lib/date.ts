/** Calendar date in the user's local timezone, suitable for date inputs. */
export function localDateString(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function todayDateRange() {
  const today = localDateString();
  return { fromDate: today, toDate: today };
}
