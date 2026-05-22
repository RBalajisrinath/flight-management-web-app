import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  BookingStep,
  Flight,
  PassengerFormData,
  SearchQuery,
  Seat,
} from "@/types/database";

interface FlightStoreState {
  searchQuery: SearchQuery | null;
  selectedFlight: Flight | null;
  selectedSeats: Seat[];
  passengerForms: PassengerFormData[];
  bookingStep: BookingStep;
  setSearchQuery: (q: SearchQuery) => void;
  setSelectedFlight: (f: Flight | null) => void;
  toggleSeat: (seat: Seat, maxSeats: number) => void;
  clearSeats: () => void;
  setBookingStep: (step: BookingStep) => void;
  initPassengerForms: (count: number) => void;
  updatePassengerForm: (index: number, data: Partial<PassengerFormData>) => void;
  resetBookingFlow: () => void;
  resetAll: () => void;
}

const emptyPassenger = (): PassengerFormData => ({
  fullName: "",
  passportNo: "",
  nationality: "",
  dob: "",
});

export const useFlightStore = create<FlightStoreState>()(
  persist(
    (set) => ({
      searchQuery: null,
      selectedFlight: null,
      selectedSeats: [],
      passengerForms: [emptyPassenger()],
      bookingStep: "search",

      setSearchQuery: (q) => set({ searchQuery: q, bookingStep: "results" }),
      setSelectedFlight: (f) =>
        set({
          selectedFlight: f,
          selectedSeats: [],
          bookingStep: f ? "seats" : "search",
        }),
      toggleSeat: (seat, maxSeats) =>
        set((state) => {
          const exists = state.selectedSeats.find((s) => s.id === seat.id);
          if (exists) {
            return {
              selectedSeats: state.selectedSeats.filter((s) => s.id !== seat.id),
            };
          }
          if (state.selectedSeats.length >= maxSeats) {
            if (maxSeats === 1) {
              return { selectedSeats: [seat] };
            }
            return state;
          }
          return { selectedSeats: [...state.selectedSeats, seat] };
        }),
      clearSeats: () => set({ selectedSeats: [] }),
      setBookingStep: (step) => set({ bookingStep: step }),
      initPassengerForms: (count) =>
        set({
          passengerForms: Array.from({ length: count }, () => emptyPassenger()),
        }),
      updatePassengerForm: (index, data) =>
        set((state) => {
          const forms = [...state.passengerForms];
          forms[index] = { ...forms[index], ...data };
          return { passengerForms: forms };
        }),
      resetBookingFlow: () =>
        set({
          selectedFlight: null,
          selectedSeats: [],
          passengerForms: [emptyPassenger()],
          bookingStep: "search",
        }),
      resetAll: () =>
        set({
          searchQuery: null,
          selectedFlight: null,
          selectedSeats: [],
          passengerForms: [emptyPassenger()],
          bookingStep: "search",
        }),
    }),
    {
      name: "skyroute-flight-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        searchQuery: state.searchQuery,
        selectedFlight: state.selectedFlight,
        selectedSeats: state.selectedSeats,
        bookingStep: state.bookingStep,
        passengerForms: state.passengerForms.map((p) => ({
          fullName: p.fullName,
          nationality: p.nationality,
          dob: p.dob,
        })),
      }),
      merge: (persisted, current) => {
        const p = persisted as Partial<FlightStoreState>;
        const forms = (p.passengerForms ?? []).map((f) => ({
          ...emptyPassenger(),
          ...f,
          passportNo: "",
        }));
        return {
          ...current,
          ...p,
          passengerForms: forms.length ? forms : [emptyPassenger()],
        };
      },
    }
  )
);
