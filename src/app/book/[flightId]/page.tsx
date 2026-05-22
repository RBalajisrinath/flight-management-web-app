import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SeatMap } from "@/components/seats/seat-map";
import { BookingFlowClient } from "./booking-flow-client";
import type { Flight, Seat, SeatClass } from "@/types/database";

interface PageProps {
  params: Promise<{ flightId: string }>;
  searchParams: Promise<{ class?: string; passengers?: string }>;
}

export default async function BookFlightPage({ params, searchParams }: PageProps) {
  const { flightId } = await params;
  const sp = await searchParams;
  const preferredClass = (sp.class as SeatClass) ?? "economy";
  const passengers = Number(sp.passengers ?? 1);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/book/${flightId}`);
  }

  const { data: flight } = await supabase
    .from("flights")
    .select("*")
    .eq("id", flightId)
    .single();

  if (!flight) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12 text-center">
        <p>Flight not found.</p>
        <Link href="/" className="mt-4 inline-block text-sky-600">
          Back to search
        </Link>
      </main>
    );
  }

  const { data: seats } = await supabase
    .from("seats")
    .select("*")
    .eq("flight_id", flightId)
    .order("seat_number");

  const f = flight as Flight;
  const seatList = (seats ?? []) as Seat[];

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link
        href={`/results?origin=${f.origin}&destination=${f.destination}&date=${f.departs_at.slice(0, 10)}&passengers=${passengers}`}
        className="text-sm text-sky-600 hover:underline"
      >
        ← Back to results
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        Select your seat · {f.flight_no}
      </h1>
      <p className="text-sm text-slate-600">
        {f.origin} → {f.destination} · Prefer {preferredClass}
      </p>

      <div className="mt-6">
        <SeatMap
          flightId={flightId}
          initialSeats={seatList}
          maxSeats={passengers}
        />
      </div>

      <BookingFlowClient
        flight={f}
        preferredClass={preferredClass}
        passengers={passengers}
      />
    </main>
  );
}
