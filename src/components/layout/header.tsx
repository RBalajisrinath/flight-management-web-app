"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plane, LogOut, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUserStore } from "@/stores/user-store";
import { useFlightStore } from "@/stores/flight-store";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Search" },
  { href: "/bookings", label: "My Bookings" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useUserStore((s) => s.session);
  const resetUser = useUserStore((s) => s.reset);
  const resetFlight = useFlightStore((s) => s.resetAll);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    resetUser();
    resetFlight();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-sky-700">
          <Plane className="h-5 w-5" aria-hidden />
          <span>SkyRoute</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname === item.href
                  ? "bg-sky-50 text-sky-800"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              {item.label}
            </Link>
          ))}
          {session ? (
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="ml-1 flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              <User className="h-4 w-4" />
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
