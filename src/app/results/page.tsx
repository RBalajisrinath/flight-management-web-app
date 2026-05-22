import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  defaultSearchDate,
  calcSeatPrice,
  formatDuration,
  formatFlightDate,
  formatFlightTime,
  utcDateKey,
} from "@/lib/utils";
import type { Flight, SeatClass } from "@/types/database";
import { format, parseISO } from "date-fns";

interface PageProps {
  searchParams: Promise<{
    origin?: string;
    destination?: string;
    date?: string;
    passengers?: string;
  }>;
}

const CLASS_MULTIPLIER: Record<SeatClass, number> = {
  economy: 1,
  business: 1.85,
  first: 2.6,
};

export default async function ResultsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const origin = params.origin ?? "DEL";
  const destination = params.destination ?? "BOM";
  const date = params.date ?? defaultSearchDate();
  const passengers = Number(params.passengers ?? 1);

  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const { data: routeFlights, error } = await supabase
    .from("flights")
    .select("*")
    .eq("origin", origin)
    .eq("destination", destination)
    .eq("status", "scheduled")
    .order("departs_at", { ascending: true });

  const all = (routeFlights ?? []) as Flight[];
  const list = all.filter(
    (f) => utcDateKey(f.departs_at) === date && f.departs_at >= nowIso
  );

  const seen = new Set<string>();
  const suggestedDates: string[] = [];
  for (const f of all) {
    if (f.departs_at < nowIso) continue;
    const d = utcDateKey(f.departs_at);
    if (!seen.has(d)) {
      seen.add(d);
      suggestedDates.push(d);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <Link href="/" className="text-sm text-sky-600 hover:underline">
          ← New search
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          {origin} → {destination}
        </h1>
        <p className="text-sm text-slate-600">
          {format(parseISO(`${date}T12:00:00.000Z`), "EEE, d MMM yyyy")} ·{" "}
          {passengers} passenger{passengers > 1 ? "s" : ""}
        </p>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Database error: {error.message}
        </p>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-slate-600">
          <p>No flights on this route for the selected date.</p>
          {suggestedDates.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm font-medium text-slate-700">
                Pick a date with departures for {origin} → {destination}:
              </p>
              <ul className="mt-3 flex flex-wrap justify-center gap-2">
                {suggestedDates.map((d) => (
                  <li key={d}>
                    <Link
                      href={`/results?origin=${origin}&destination=${destination}&date=${d}&passengers=${passengers}`}
                      className="inline-block rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
                    >
                      {format(parseISO(`${d}T12:00:00.000Z`), "EEE, d MMM yyyy")}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-4 space-y-2 text-sm">
              <p>
                No flights in the database for this route (or all dates are in the
                past).
              </p>
              <p className="font-medium text-slate-800">
                Fix: Supabase → SQL Editor → run{" "}
                <code className="rounded bg-slate-200 px-1">supabase/full_setup.sql</code>
              </p>
              <p className="text-xs text-slate-500">
                Then search using the date shown in Table Editor → flights →
                departs_at (YYYY-MM-DD).
              </p>
            </div>
          )}
        </div>
      ) : (
        <ul className="space-y-4">
          {list.map((flight) => (
            <li
              key={flight.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-900">{flight.flight_no}</p>
                  <p className="text-sm text-slate-500">{flight.aircraft_type}</p>
                  <div className="mt-3 flex items-center gap-4 text-lg font-medium">
                    <span>{formatFlightTime(flight.departs_at)}</span>
                    <span className="text-slate-300">→</span>
                    <span>{formatFlightTime(flight.arrives_at)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDuration(flight.departs_at, flight.arrives_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase text-slate-500">from</p>
                  <p className="text-2xl font-bold text-sky-700">
                    ${Number(flight.base_price).toFixed(0)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {(["economy", "business", "first"] as SeatClass[]).map((cls) => {
                  const perPerson = calcSeatPrice(
                    Number(flight.base_price) * CLASS_MULTIPLIER[cls],
                    0
                  );
                  const groupEst = perPerson * passengers;
                  return (
                    <Link
                      key={cls}
                      href={`/book/${flight.id}?class=${cls}&passengers=${passengers}`}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm capitalize hover:border-sky-400 hover:bg-sky-50"
                    >
                      <span className="font-medium">{cls}</span>
                      <span className="ml-2 text-sky-700">
                        ${perPerson.toFixed(0)}/person
                        {passengers > 1 && (
                          <span className="text-slate-500">
                            {" "}
                            · ~${groupEst.toFixed(0)} total
                          </span>
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
