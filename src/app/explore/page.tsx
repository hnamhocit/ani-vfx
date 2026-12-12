import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreClient } from "@/components/explore/ExploreClient";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Khám phá anime | AniVFX",
  description: "Lọc anime theo thể loại, mùa phát sóng, năm và chủ đề.",
};

export default function ExplorePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-zinc-100">
      <Navbar />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Suspense
          fallback={
            <div className="h-[34rem] animate-pulse bg-white/[0.025]" />
          }
        >
          <ExploreClient />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
