"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFlightStore } from "@/stores/flight-store";
import type { Seat, SeatClass } from "@/types/database";
import { cn } from "@/lib/utils";

const CLASS_ORDER: SeatClass[] = ["first", "business", "economy"];
const CLASS_LABELS: Record<SeatClass, string> = {
  first: "First",
  business: "Business",
  economy: "Economy",
};

interface SeatMapProps {
  flightId: string;
  initialSeats: Seat[];
  maxSeats: number;
  userSeatId?: string;
}

function parseRow(seatNumber: string): number {
  return parseInt(seatNumber.replace(/\D/g, ""), 10) || 0;
}

export function SeatMap({ flightId, initialSeats, maxSeats, userSeatId }: SeatMapProps) {
  const [seats, setSeats] = useState<Seat[]>(initialSeats);
  const selectedSeats = useFlightStore((s) => s.selectedSeats);
  const toggleSeat = useFlightStore((s) => s.toggleSeat);

  useEffect(() => {
    setSeats(initialSeats);
  }, [initialSeats]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`seats-${flightId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "seats",
          filter: `flight_id=eq.${flightId}`,
        },
        (payload) => {
          const updated = payload.new as Seat;
          setSeats((prev) =>
            prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
          );
          if (!updated.is_available) {
            useFlightStore.setState((state) => ({
              selectedSeats: state.selectedSeats.filter((s) => s.id !== updated.id),
            }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [flightId]);

  const byClass = useMemo(() => {
    const map: Record<SeatClass, Seat[]> = {
      economy: [],
      business: [],
      first: [],
    };
    for (const s of seats) {
      map[s.class].push(s);
    }
    for (const c of CLASS_ORDER) {
      map[c].sort((a, b) => parseRow(a.seat_number) - parseRow(b.seat_number));
    }
    return map;
  }, [seats]);

  const handleSelect = useCallback(
    (seat: Seat) => {
      if (!seat.is_available) return;
      toggleSeat(seat, maxSeats);
    },
    [toggleSeat, maxSeats]
  );

  function seatState(seat: Seat): "available" | "selected" | "occupied" | "yours" {
    if (userSeatId && seat.id === userSeatId) return "yours";
    if (selectedSeats.some((s) => s.id === seat.id)) return "selected";
    if (!seat.is_available) return "occupied";
    return "available";
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 touch-pan-x sm:p-4">
      <p className="mb-3 text-center text-sm font-medium text-slate-700">
        Select {maxSeats} seat{maxSeats > 1 ? "s" : ""} ·{" "}
        <span className="text-sky-700">
          {selectedSeats.length}/{maxSeats} chosen
        </span>
      </p>

      <div className="mb-4 flex flex-wrap justify-center gap-3 text-xs sm:text-sm">
        {(
          [
            ["available", "bg-emerald-100 border-emerald-400"],
            ["selected", "bg-sky-500 border-sky-600 text-white"],
            ["occupied", "bg-slate-300 border-slate-400"],
            ["yours", "bg-amber-200 border-amber-500"],
          ] as const
        ).map(([key, cls]) => (
          <span key={key} className="flex items-center gap-1.5 capitalize">
            <span className={cn("h-4 w-4 rounded border", cls)} />
            {key}
          </span>
        ))}
      </div>

      <div className="mx-auto min-w-[280px] max-w-md">
        <div className="mb-6 rounded-t-full border-2 border-dashed border-slate-300 py-2 text-center text-xs text-slate-500">
          Front of aircraft
        </div>

        {CLASS_ORDER.map((cls) => {
          const classSeats = byClass[cls];
          if (classSeats.length === 0) return null;
          const rows = Array.from(
            new Set(classSeats.map((s) => parseRow(s.seat_number)))
          ).sort((a, b) => a - b);

          return (
            <section key={cls} className="mb-6">
              <h3 className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-slate-600">
                {CLASS_LABELS[cls]}
              </h3>
              <div className="space-y-2">
                {rows.map((row) => {
                  const rowSeats = classSeats.filter(
                    (s) => parseRow(s.seat_number) === row
                  );
                  return (
                    <div
                      key={row}
                      className="flex items-center justify-center gap-2"
                    >
                      <span className="w-6 text-right text-xs text-slate-400">
                        {row}
                      </span>
                      <div className="flex gap-1.5 sm:gap-2">
                        {rowSeats.map((seat, idx) => (
                          <div key={seat.id} className="flex items-center gap-1.5 sm:gap-2">
                            {idx === 2 && (
                              <span className="w-3 sm:w-6" aria-hidden />
                            )}
                            <SeatButton
                              seat={seat}
                              state={seatState(seat)}
                              onSelect={handleSelect}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function SeatButton({
  seat,
  state,
  onSelect,
}: {
  seat: Seat;
  state: "available" | "selected" | "occupied" | "yours";
  onSelect: (s: Seat) => void;
}) {
  const disabled = state === "occupied" || state === "yours";

  return (
    <button
      type="button"
      disabled={disabled}
      title={`${seat.seat_number} · ${seat.class}${
        seat.extra_fee > 0 ? ` · +$${seat.extra_fee}` : ""
      }`}
      onClick={() => onSelect(seat)}
      className={cn(
        "h-9 w-9 rounded-md border text-xs font-medium transition sm:h-10 sm:w-10",
        state === "available" &&
          "border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 active:scale-95",
        state === "selected" &&
          "border-sky-600 bg-sky-500 text-white shadow-md",
        state === "occupied" &&
          "cursor-not-allowed border-slate-400 bg-slate-300 text-slate-500",
        state === "yours" &&
          "cursor-default border-amber-500 bg-amber-200 text-amber-900"
      )}
    >
      {seat.seat_number.replace(/^\d+/, "")}
    </button>
  );
}
