"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUserStore } from "@/stores/user-store";
import { useFlightStore } from "@/stores/flight-store";

export function StoreHydration() {
  const setSession = useUserStore((s) => s.setSession);
  const resetUser = useUserStore((s) => s.reset);
  const resetFlight = useFlightStore((s) => s.resetAll);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === "SIGNED_OUT") {
        resetUser();
        resetFlight();
      }
    });

    return () => subscription.unsubscribe();
  }, [setSession, resetUser, resetFlight]);

  return null;
}
