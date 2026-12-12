import { Suspense } from "react";
import { AnimeRow } from "@/components/AnimeRow";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/HeroSection";
import { HomePageClient } from "@/components/home/HomePageClient";
import { Navbar } from "@/components/Navbar";
import { WelcomeHeader } from "@/components/WelcomeHeader";
import { getHomeAnimeLists } from "@/services/anilist-server";

function HomePageFallback() {
  return (
    <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl 2xl:max-w-[1540px] mx-auto w-full px-3.5 sm:px-6 md:px-8 pt-4 sm:pt-6 pb-12 space-y-5 sm:space-y-8">
        <WelcomeHeader />
        <HeroSection featuredList={[]} isLoading />
        <div className="space-y-8 pt-2">
          <AnimeRow title="Đang phát sóng mùa này" animes={[]} isLoading />
          <AnimeRow title="Top thịnh hành" animes={[]} isLoading />
          <AnimeRow title="Sắp ra mắt" animes={[]} isLoading />
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function HomePage() {
  const listsPromise = getHomeAnimeLists();
  return (
    <Suspense fallback={<HomePageFallback />}>
      <HomePageClient listsPromise={listsPromise} />
    </Suspense>
  );
}
