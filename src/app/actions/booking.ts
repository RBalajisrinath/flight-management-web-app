"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Booking, PassengerFormData } from "@/types/database";

export interface SeatBookingItem {
  seatId: string;
  price: number;
  passenger: PassengerFormData;
}

export async function reserveSeatsAndBook(
  flightId: string,
  items: SeatBookingItem[]
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in to book a flight." };
  }

  if (items.length === 0) {
    return { error: "No seats selected." };
  }

  const bookings: Booking[] = [];

  for (const item of items) {
    const { data: booking, error: rpcError } = await supabase.rpc("reserve_seat", {
      p_flight_id: flightId,
      p_seat_id: item.seatId,
      p_total_price: item.price,
    });

    if (rpcError || !booking) {
      return {
        error:
          rpcError?.message ??
          `Could not reserve seat. ${bookings.length} of ${items.length} were booked — check My Bookings.`,
      };
    }

    const { error: passengerError } = await supabase.from("passengers").insert({
      booking_id: booking.id,
      full_name: item.passenger.fullName,
      passport_no: item.passenger.passportNo,
      nationality: item.passenger.nationality,
      dob: item.passenger.dob,
    });

    if (passengerError) {
      return { error: passengerError.message };
    }

    bookings.push(booking as Booking);
  }

  revalidatePath("/bookings");
  return { bookings };
}

export async function cancelBookingAction(bookingId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_booking", {
    p_booking_id: bookingId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/bookings");
  return { booking: data };
}

export async function rescheduleBookingAction(
  bookingId: string,
  newFlightId: string
) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reschedule_booking", {
    p_booking_id: bookingId,
    p_new_flight_id: newFlightId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/bookings");
  return { booking: data };
}
