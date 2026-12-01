import Link from "next/link";
import type { Metadata } from "next";
import { HomeSearchBar } from "@/components/home/home-search-bar";

export const metadata: Metadata = {
  title: "Verified local suppliers near you",
  description: "Discover verified local shops and suppliers across every category. Contact directly on WhatsApp.",
};

export default function Home() {
  const platform = process.env.NEXT_PUBLIC_PLATFORM_NAME || "Talaro";

  return (
    <main className="talaro-page w-full">
      {/* Hero Section */}
      <section className="talaro-hero py-20 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-5xl text-center">
          <div className="talaro-eyebrow mb-6">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
            Verified sellers
          </div>

          <h1 className="display-md text-primary mb-6">
            Find verified local suppliers near you
          </h1>

          <p className="heading-sm text-secondary max-w-2xl mx-auto mb-10">
            Find verified suppliers and contact them directly on {platform}.
          </p>

          {/* Search Bar */}
          <div className="flex justify-center mb-8">
            <HomeSearchBar />
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/sellers"
              className="talaro-primary-action"
            >
              <span>Browse all sellers</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>

            <Link
              href="/become-a-seller"
              className="talaro-secondary-action"
            >
              Become a seller
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 container mx-auto max-w-5xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="talaro-card">
            <div className="talaro-icon-box mb-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="heading-sm text-primary mb-2">Verified sellers</h3>
            <p className="text-md text-secondary">
              Every seller is reviewed before being listed.
            </p>
          </div>

          <div className="talaro-card">
            <div className="talaro-icon-box mb-4">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
              </svg>
            </div>
            <h3 className="heading-sm text-primary mb-2">Direct contact</h3>
            <p className="text-md text-secondary">
              Message a seller directly on WhatsApp.
            </p>
          </div>

          <div className="talaro-card">
            <div className="talaro-icon-box mb-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h3 className="heading-sm text-primary mb-2">Search nearby</h3>
            <p className="text-md text-secondary">
              Filter sellers by city or pincode.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
