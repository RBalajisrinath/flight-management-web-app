import { FlightSearchForm } from "@/components/search/flight-search-form";

export default function HomePage() {
  return (
    <main>
      <section className="bg-gradient-to-b from-sky-50 to-white px-4 py-10 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Find your next flight
          </h1>
          <p className="mt-2 text-slate-600 sm:text-lg">
            Search routes across India, pick your seat live, and manage bookings in one place.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 pb-16 -mt-4">
        <FlightSearchForm />
      </section>
    </main>
  );
}
