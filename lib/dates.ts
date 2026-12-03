export function secondsNow() {
  return Date.now() / 1000;
}

/** Seconds in 0..48. Safe to add to grain cell ids in float32. */
export function grainClock() {
  return (performance.now() % 48000) / 1000;
}

export function todayISO(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatStamp(isoDate: string, shortYear: boolean) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  if (shortYear) return `'${year.slice(-2)}.${month}.${day}`;
  return `${year}.${month}.${day}`;
}

export function filmFileName(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `film_${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.jpg`;
}

export function formatExifDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function dateFromStamp(isoDate: string, clock: string | null) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const now = new Date();
  if (!match) return now;
  let hours = now.getHours();
  let minutes = now.getMinutes();
  let seconds = now.getSeconds();
  if (clock) {
    const parts = clock.split(":").map((part) => Number(part));
    if (parts.length >= 2 && parts.every((part) => Number.isFinite(part))) {
      hours = parts[0] ?? hours;
      minutes = parts[1] ?? minutes;
      seconds = parts[2] ?? 0;
    }
  }
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    hours,
    minutes,
    seconds,
  );
}

export function uniqueFilmName(date: Date, taken: string[]) {
  const base = filmFileName(date);
  if (!taken.includes(base)) return base;
  const stem = base.replace(/\.jpg$/i, "");
  let index = 2;
  while (taken.includes(`${stem}_${index}.jpg`)) index += 1;
  return `${stem}_${index}.jpg`;
}
