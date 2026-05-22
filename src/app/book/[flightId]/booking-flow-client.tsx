"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFlightStore } from "@/stores/flight-store";
import { reserveSeatsAndBook } from "@/app/actions/booking";
import { calcGroupTotal, calcSeatPrice } from "@/lib/utils";
import type { Flight, SeatClass } from "@/types/database";

interface Props {
  flight: Flight;
  preferredClass: SeatClass;
  passengers: number;
}

export function BookingFlowClient({
  flight,
  preferredClass,
  passengers,
}: Props) {
  const router = useRouter();
  const selectedSeats = useFlightStore((s) => s.selectedSeats);
  const passengerForms = useFlightStore((s) => s.passengerForms);
  const initPassengerForms = useFlightStore((s) => s.initPassengerForms);
  const updatePassengerForm = useFlightStore((s) => s.updatePassengerForm);
  const setSelectedFlight = useFlightStore((s) => s.setSelectedFlight);
  const resetBookingFlow = useFlightStore((s) => s.resetBookingFlow);
  const [step, setStep] = useState<"seat" | "form">("seat");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedFlight(flight);
    initPassengerForms(passengers);
  }, [flight, passengers, setSelectedFlight, initPassengerForms]);

  const base = Number(flight.base_price);
  const total =
    selectedSeats.length > 0 ? calcGroupTotal(base, selectedSeats) : 0;

  const seatsReady = selectedSeats.length === passengers;

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!seatsReady || total === 0) return;

    setLoading(true);
    setError(null);

    const ordered = [...selectedSeats].sort((a, b) =>
      a.seat_number.localeCompare(b.seat_number, undefined, { numeric: true })
    );
    const items = ordered.map((seat, i) => ({
      seatId: seat.id,
      price: calcSeatPrice(base, Number(seat.extra_fee)),
      passenger: passengerForms[i],
    }));

    const result = await reserveSeatsAndBook(flight.id, items);

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    resetBookingFlow();
    const ids = result.bookings!.map((b) => b.id).join(",");
    router.push(`/confirmation/${result.bookings![0].id}?ids=${ids}`);
  }

  if (step === "seat") {
    return (
      <div className="mt-6 sticky bottom-0 border-t border-slate-200 bg-white/95 py-4 backdrop-blur">
        {selectedSeats.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">
                Seats:{" "}
                {selectedSeats.map((s) => s.seat_number).join(", ")}
              </p>
              <p className="text-sm text-slate-600">
                ${total.toFixed(2)} total · {passengers} passenger
                {passengers > 1 ? "s" : ""} (1 seat each)
              </p>
              {!seatsReady && (
                <p className="text-sm text-amber-700">
                  Pick {passengers - selectedSeats.length} more seat
                  {passengers - selectedSeats.length > 1 ? "s" : ""}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={!seatsReady}
              onClick={() => setStep("form")}
              className="rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        ) : (
          <p className="text-center text-sm text-slate-500">
            Select {passengers} seat{passengers > 1 ? "s" : ""} ({preferredClass}{" "}
            recommended)
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleBook}
      className="mt-6 space-y-6 rounded-xl border border-slate-200 bg-white p-4"
    >
      <h2 className="font-semibold text-slate-900">Passenger details</h2>

      {passengerForms.slice(0, passengers).map((form, index) => (
        <fieldset
          key={index}
          className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/50 p-4"
        >
          <legend className="text-sm font-semibold text-slate-800">
            Passenger {index + 1} · Seat {selectedSeats[index]?.seat_number}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-sm font-medium">Full name</label>
              <input
                required
                value={form.fullName}
                onChange={(e) =>
                  updatePassengerForm(index, { fullName: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Passport number</label>
              <input
                required
                value={form.passportNo}
                onChange={(e) =>
                  updatePassengerForm(index, { passportNo: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Nationality</label>
              <input
                required
                value={form.nationality}
                onChange={(e) =>
                  updatePassengerForm(index, { nationality: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Date of birth</label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) =>
                  updatePassengerForm(index, { dob: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </fieldset>
      ))}

      <div className="rounded-lg bg-sky-50 px-4 py-3 text-sm">
        <span className="font-medium text-slate-900">Total: </span>
        <span className="text-lg font-bold text-sky-700">${total.toFixed(2)}</span>
        <span className="text-slate-600">
          {" "}
          ({passengers} ticket{passengers > 1 ? "s" : ""})
        </span>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setStep("seat")}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={loading || !seatsReady}
          className="flex-1 rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
        >
          {loading ? "Booking…" : `Confirm ${passengers} booking${passengers > 1 ? "s" : ""}`}
        </button>
      </div>
    </form>
  );
}
