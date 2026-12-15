"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useMiniPlayerStore } from "@/store/useMiniPlayerStore";

export function ScrollToTop() {
  const { t } = useI18n();
  const hasMiniPlayer = useMiniPlayerStore((s) => Boolean(s.session));
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!isVisible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      className={`fixed right-4 sm:right-8 z-50 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#141624]/95 md:bg-[#141624]/90 hover:bg-[#1f233a] border border-purple-500/40 hover:border-purple-400 text-white flex items-center justify-center shadow-lg md:shadow-2xl md:shadow-purple-600/40 md:backdrop-blur-md hover:scale-110 active:scale-95 transition-[transform,background-color,border-color,bottom] cursor-pointer group ${
        hasMiniPlayer ? "bottom-64 sm:bottom-72" : "bottom-20 md:bottom-8"
      }`}
      title={t("Cuộn lên đầu trang")}
      aria-label={t("Cuộn lên đầu trang")}
    >
      <ArrowUp className="w-5 h-5 text-purple-300 group-hover:text-white group-hover:-translate-y-0.5 transition-transform" />
    </button>
  );
}
