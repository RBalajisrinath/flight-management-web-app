"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useUserStore } from "@/stores/user-store";
import { useFlightStore } from "@/stores/flight-store";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  cancelBookingAction,
  rescheduleBookingAction,
} from "@/app/actions/booking";
import {
  formatFlightDate,
  formatFlightTime,
} from "@/lib/utils";
import type { BookingWithDetails, Flight } from "@/types/database";
import { cn } from "@/lib/utils";

const STATUS_STYLES = {
  confirmed: "bg-emerald-100 text-emerald-800",
  rescheduled: "bg-amber-100 text-amber-800",
  cancelled: "bg-slate-200 text-slate-600",
};

interface Props {
  initialBookings: BookingWithDetails[];
}

export function BookingsClient({ initialBookings }: Props) {
  const [bookings, setBookings] = useState(initialBookings);
  const [online, setOnline] = useState(true);
  const setCachedBookings = useUserStore((s) => s.setCachedBookings);
  const cachedBookings = useUserStore((s) => s.cachedBookings);
  const resetFlight = useFlightStore((s) => s.resetBookingFlow);

  const [cancelId, setCancelId] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingWithDetails | null>(null);
  const [altFlights, setAltFlights] = useState<Flight[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCachedBookings(initialBookings);
  }, [initialBookings, setCachedBookings]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const display = online ? bookings : cachedBookings.length ? cachedBookings : bookings;

  async function handleCancel() {
    if (!cancelId) return;
    setLoading(true);
    setError(null);
    const result = await cancelBookingAction(cancelId);
    setLoading(false);
    setCancelId(null);

    if (result.error) {
      setError(result.error);
      return;
    }

    setBookings((prev) =>
      prev.map((b) =>
        b.id === cancelId ? { ...b, status: "cancelled" as const } : b
      )
    );
    resetFlight();
  }

  async function openReschedule(booking: BookingWithDetails) {
    setRescheduleTarget(booking);
    setError(null);
    const supabase = createClient();
    const { data } = await supabase
      .from("flights")
      .select("*")
      .eq("origin", booking.flight.origin)
      .eq("destination", booking.flight.destination)
      .eq("status", "scheduled")
      .neq("id", booking.flight_id)
      .gt("departs_at", new Date().toISOString())
      .order("departs_at");

    setAltFlights((data ?? []) as Flight[]);
  }

  async function handleReschedule(newFlightId: string) {
    if (!rescheduleTarget) return;
    setLoading(true);
    setError(null);
    const result = await rescheduleBookingAction(
      rescheduleTarget.id,
      newFlightId
    );
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    window.location.reload();
  }

  if (display.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <p className="text-slate-600">No bookings yet.</p>
        <Link href="/" className="mt-4 inline-block text-sky-600 hover:underline">
          Search flights
        </Link>
      </div>
    );
  }

  return (
    <>
      {!online && (
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline — showing last saved bookings.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <ul className="mt-6 space-y-4">
        {display.map((b) => (
          <li
            key={b.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono font-semibold">{b.pnr_code}</p>
                <p className="text-sm text-slate-600">
                  {b.flight.flight_no} · {b.flight.origin} → {b.flight.destination}
                </p>
                <p className="text-sm text-slate-500">
                  {formatFlightDate(b.flight.departs_at)} at{" "}
                  {formatFlightTime(b.flight.departs_at)} · Seat {b.seat.seat_number}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
                  STATUS_STYLES[b.status]
                )}
              >
                {b.status}
              </span>
            </div>

            {(b.status === "confirmed" || b.status === "rescheduled") && online && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openReschedule(b)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
                >
                  Reschedule
                </button>
                <button
                  type="button"
                  onClick={() => setCancelId(b.id)}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                >
                  Cancel
                </button>
                <Link
                  href={`/confirmation/${b.id}`}
                  className="rounded-lg px-3 py-1.5 text-sm text-sky-600 hover:underline"
                >
                  View ticket
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={!!cancelId}
        title="Cancel booking?"
        message="This will release your seat. Cancellations within 2 hours of departure are not permitted."
        confirmLabel="Yes, cancel"
        variant="danger"
        onConfirm={handleCancel}
        onCancel={() => setCancelId(null)}
      />

      {rescheduleTarget && (
        <dialog
          open
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6">
            <h2 className="font-semibold">Pick a new flight</h2>
            <p className="mt-1 text-sm text-slate-600">
              Same route: {rescheduleTarget.flight.origin} →{" "}
              {rescheduleTarget.flight.destination}
            </p>
            {altFlights.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No alternative flights.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {altFlights.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleReschedule(f.id)}
                      className="w-full rounded-lg border border-slate-200 p-3 text-left text-sm hover:border-sky-400"
                    >
                      <span className="font-medium">{f.flight_no}</span>
                      <span className="ml-2 text-slate-500">
                        {formatFlightDate(f.departs_at)} · $
                        {Number(f.base_price).toFixed(0)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-4 text-sm text-slate-600 hover:underline"
              onClick={() => setRescheduleTarget(null)}
            >
              Close
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
