import { clsx, type ClassValue } from "clsx";
import { addDays, differenceInMinutes, format, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDuration(departs: string, arrives: string): string {
  const mins = differenceInMinutes(parseISO(arrives), parseISO(departs));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatFlightTime(iso: string): string {
  return format(parseISO(iso), "HH:mm");
}

export function formatFlightDate(iso: string): string {
  return format(parseISO(iso), "EEE, d MMM yyyy");
}

export function calcSeatPrice(basePrice: number, seatExtra: number): number {
  return Number((basePrice + seatExtra).toFixed(2));
}

export function calcGroupTotal(
  basePrice: number,
  seats: { extra_fee: number }[]
): number {
  const sum = seats.reduce(
    (acc, s) => acc + calcSeatPrice(basePrice, Number(s.extra_fee)),
    0
  );
  return Number(sum.toFixed(2));
}

/** Seed flights depart ~2–8 days ahead; default search date matches SK101 (DEL→BOM). */
export function defaultSearchDate(): string {
  return format(addDays(new Date(), 3), "yyyy-MM-dd");
}

export function dayRangeUtc(date: string): { start: string; end: string } {
  const start = `${date}T00:00:00.000Z`;
  const end = format(addDays(parseISO(date), 1), "yyyy-MM-dd") + "T00:00:00.000Z";
  return { start, end };
}

/** UTC calendar day from ISO timestamp (matches date picker YYYY-MM-DD). */
export function utcDateKey(iso: string): string {
  return iso.slice(0, 10);
}

export const AIRPORTS = [
  { code: "DEL", city: "Delhi" },
  { code: "BOM", city: "Mumbai" },
  { code: "BLR", city: "Bengaluru" },
  { code: "HYD", city: "Hyderabad" },
] as const;
