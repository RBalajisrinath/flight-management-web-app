"use client";

import { useRouter } from "next/navigation";
import { useFlightStore } from "@/stores/flight-store";
import { AIRPORTS, defaultSearchDate } from "@/lib/utils";
import { ArrowLeftRight } from "lucide-react";

export function FlightSearchForm() {
  const router = useRouter();
  const searchQuery = useFlightStore((s) => s.searchQuery);
  const setSearchQuery = useFlightStore((s) => s.setSearchQuery);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const origin = fd.get("origin") as string;
    const destination = fd.get("destination") as string;
    const date = fd.get("date") as string;
    const passengers = Number(fd.get("passengers"));

    if (origin === destination) return;

    setSearchQuery({ origin, destination, date, passengers });
    router.push(
      `/results?origin=${origin}&destination=${destination}&date=${date}&passengers=${passengers}`
    );
  }

  const defaultDate = searchQuery?.date ?? defaultSearchDate();

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="origin" className="text-sm font-medium text-slate-700">
            From
          </label>
          <select
            id="origin"
            name="origin"
            required
            defaultValue={searchQuery?.origin ?? "DEL"}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            {AIRPORTS.map((a) => (
              <option key={a.code} value={a.code}>
                {a.city} ({a.code})
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <label htmlFor="destination" className="text-sm font-medium text-slate-700">
            To
          </label>
          <select
            id="destination"
            name="destination"
            required
            defaultValue={searchQuery?.destination ?? "BOM"}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            {AIRPORTS.map((a) => (
              <option key={a.code} value={a.code}>
                {a.city} ({a.code})
              </option>
            ))}
          </select>
          <ArrowLeftRight
            className="absolute right-0 top-9 hidden h-4 w-4 text-slate-300 lg:block lg:-left-6"
            aria-hidden
          />
        </div>
        <div>
          <label htmlFor="date" className="text-sm font-medium text-slate-700">
            Departure date
          </label>
          <input
            id="date"
            name="date"
            type="date"
            required
            defaultValue={defaultDate}
            min={new Date().toISOString().slice(0, 10)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="passengers" className="text-sm font-medium text-slate-700">
            Passengers
          </label>
          <select
            id="passengers"
            name="passengers"
            defaultValue={String(searchQuery?.passengers ?? 1)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "passenger" : "passengers"}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Default date is 3 days ahead — all routes (DEL→BOM, BOM→BLR, BLR→HYD, HYD→DEL)
        have flights that day. Other dates show only some routes.
      </p>
      <button
        type="submit"
        className="mt-4 w-full rounded-lg bg-sky-600 py-3 text-sm font-semibold text-white hover:bg-sky-700 sm:w-auto sm:px-8"
      >
        Search flights
      </button>
    </form>
  );
}
