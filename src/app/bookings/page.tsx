import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { BookingsClient } from "./bookings-client";
import type { BookingWithDetails } from "@/types/database";

export default async function BookingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/bookings");
  }

  const { data: rows } = await supabase
    .from("bookings")
    .select(`*, flight:flights(*), seat:seats(*), passengers(*)`)
    .eq("user_id", user.id)
    .order("booked_at", { ascending: false });

  const bookings = (rows ?? []) as BookingWithDetails[];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
      <p className="mt-1 text-sm text-slate-600">
        Reschedule, cancel, or view trip details. Cached for offline viewing.
      </p>
      <BookingsClient initialBookings={bookings} />
    </main>
  );
}
