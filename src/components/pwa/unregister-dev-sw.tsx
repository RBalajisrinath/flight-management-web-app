"use client";

import { useEffect } from "react";

/** Remove broken dev service worker left over from next-pwa NetworkOnly mode */
export function UnregisterDevSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.getRegistrations().then((regs) => {
      for (const reg of regs) {
        reg.unregister();
      }
    });
  }, []);

  return null;
}
