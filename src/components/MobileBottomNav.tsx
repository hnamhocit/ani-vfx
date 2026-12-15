"use client";

import { CalendarDays, Compass, Home, Library, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const openSearchModal = useAnimeAppStore((s) => s.openSearchModal);

  const items = [
    { href: "/", label: t("Trang chủ"), icon: Home, active: pathname === "/" },
    {
      href: "/explore",
      label: t("Khám phá"),
      icon: Compass,
      active: pathname.startsWith("/explore"),
    },
    {
      href: "/schedule",
      label: t("Lịch chiếu"),
      icon: CalendarDays,
      active: pathname.startsWith("/schedule"),
    },
    {
      href: "/library",
      label: t("Thư viện"),
      icon: Library,
      active: pathname.startsWith("/library"),
    },
  ];

  return (
    <nav
      aria-label={t("Điều hướng di động")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0c10]/95 backdrop-blur-lg md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="grid grid-cols-5 items-center h-14 px-1">
        {items.slice(0, 2).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold transition-colors ${
                item.active ? "text-violet-300" : "text-zinc-400"
              }`}
            >
              <Icon className="size-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openSearchModal}
          aria-label={t("Tìm kiếm anime")}
          className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-zinc-300"
        >
          <span className="grid size-8 place-items-center rounded-full bg-violet-600 text-white shadow-md shadow-violet-600/40">
            <Search className="size-4" />
          </span>
        </button>

        {items.slice(2).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold transition-colors ${
                item.active ? "text-violet-300" : "text-zinc-400"
              }`}
            >
              <Icon className="size-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
