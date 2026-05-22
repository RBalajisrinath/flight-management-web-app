import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <WifiOff className="h-12 w-12 text-slate-400" aria-hidden />
      <h1 className="mt-4 text-xl font-bold text-slate-900">You&apos;re offline</h1>
      <p className="mt-2 text-sm text-slate-600">
        Flight search needs a connection. Your saved bookings are still available
        on the My Bookings page.
      </p>
      <Link
        href="/bookings"
        className="mt-6 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
      >
        View cached bookings
      </Link>
    </main>
  );
}
