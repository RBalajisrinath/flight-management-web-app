import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { BookingWithDetails } from "@/types/database";
import type { Session } from "@supabase/supabase-js";

interface UserStoreState {
  session: Session | null;
  cachedBookings: BookingWithDetails[];
  setSession: (s: Session | null) => void;
  setCachedBookings: (b: BookingWithDetails[]) => void;
  reset: () => void;
}

export const useUserStore = create<UserStoreState>()(
  persist(
    (set) => ({
      session: null,
      cachedBookings: [],
      setSession: (s) => set({ session: s }),
      setCachedBookings: (b) => set({ cachedBookings: b }),
      reset: () => set({ session: null, cachedBookings: [] }),
    }),
    {
      name: "skyroute-user-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        session: state.session
          ? {
              access_token: state.session.access_token,
              refresh_token: state.session.refresh_token,
              expires_at: state.session.expires_at,
              expires_in: state.session.expires_in,
              token_type: state.session.token_type,
              user: state.session.user,
            }
          : null,
        cachedBookings: state.cachedBookings,
      }),
    }
  )
);
