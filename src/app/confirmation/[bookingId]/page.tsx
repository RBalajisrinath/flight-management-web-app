import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  formatFlightDate,
  formatFlightTime,
  formatDuration,
} from "@/lib/utils";

interface PageProps {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ ids?: string }>;
}

export default async function ConfirmationPage({
  params,
  searchParams,
}: PageProps) {
  const { bookingId } = await params;
  const { ids } = await searchParams;
  const bookingIds = ids?.split(",").filter(Boolean) ?? [bookingId];

  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("bookings")
    .select(`*, flight:flights(*), seat:seats(*), passengers(*)`)
    .in("id", bookingIds)
    .order("booked_at", { ascending: true });

  if (!rows?.length) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12 text-center">
        <p>Booking not found.</p>
        <Link href="/bookings" className="text-sky-600">
          My bookings
        </Link>
      </main>
    );
  }

  const first = rows[0];
  const flight = first.flight as {
    flight_no: string;
    origin: string;
    destination: string;
    departs_at: string;
    arrives_at: string;
  };
  const groupTotal = rows.reduce((sum, b) => sum + Number(b.total_price), 0);

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-6 text-center">
        <p className="text-sm font-medium uppercase tracking-wide text-emerald-700">
          {rows.length > 1 ? `${rows.length} bookings confirmed` : "Booking confirmed"}
        </p>
        {rows.length === 1 ? (
          <>
            <p className="mt-2 font-mono text-3xl font-bold tracking-widest text-slate-900">
              {first.pnr_code}
            </p>
            <p className="mt-1 text-sm text-slate-600">Your PNR — save this code</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            Each traveler has a separate PNR below
          </p>
        )}
      </div>

      <div className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <p className="text-sm text-slate-500">Flight</p>
          <p className="font-semibold">
            {flight.flight_no} · {flight.origin} → {flight.destination}
          </p>
          <p className="text-sm text-slate-600">
            {formatFlightDate(flight.departs_at)} ·{" "}
            {formatFlightTime(flight.departs_at)} –{" "}
            {formatFlightTime(flight.arrives_at)} (
            {formatDuration(flight.departs_at, flight.arrives_at)})
          </p>
        </div>

        <div>
          <p className="text-sm font-medium text-slate-700">Travelers</p>
          <ul className="mt-2 space-y-3">
            {rows.map((b) => {
              const seat = b.seat as { seat_number: string; class: string };
              const pax = b.passengers as { full_name: string }[];
              return (
                <li
                  key={b.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                >
                  <p className="font-medium">{pax[0]?.full_name}</p>
                  <p className="text-slate-600 capitalize">
                    Seat {seat.seat_number} · {seat.class}
                  </p>
                  <p className="font-mono text-slate-800">PNR {b.pnr_code}</p>
                  <p className="text-sky-700">${Number(b.total_price).toFixed(2)}</p>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="text-sm text-slate-500">Total paid</p>
          <p className="text-xl font-bold text-sky-700">
            ${groupTotal.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/bookings"
          className="flex-1 rounded-lg bg-sky-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-sky-700"
        >
          My bookings
        </Link>
        <Link
          href="/"
          className="flex-1 rounded-lg border border-slate-300 py-2.5 text-center text-sm font-medium hover:bg-slate-50"
        >
          Book another flight
        </Link>
      </div>
    </main>
  );
}
