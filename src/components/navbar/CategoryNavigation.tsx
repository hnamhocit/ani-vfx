import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Clock3,
  Compass,
  Flame,
  Library,
  ListFilter,
  type LucideIcon,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { homeCategoryHref, parseHomeCategory } from "@/utils/home-categories";

const NAV_ITEMS = [
  {
    id: "all" as const,
    label: "Tất cả anime",
    icon: Compass,
    activeColor: "text-purple-400",
  },
  {
    id: "now" as const,
    label: "Mùa này",
    icon: Flame,
    activeColor: "text-amber-400",
  },
  {
    id: "popular" as const,
    label: "Thịnh hành",
    icon: TrendingUp,
    activeColor: "text-indigo-400",
  },
  {
    id: "upcoming" as const,
    label: "Sắp chiếu",
    icon: CalendarDays,
    activeColor: "text-emerald-400",
  },
];

function useCurrentCategory() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return pathname === "/"
    ? parseHomeCategory(searchParams.get("category"))
    : null;
}

function DesktopDropdown({
  label,
  menuLabel,
  active,
  icon: Icon,
  children,
}: {
  label: string;
  menuLabel: string;
  active: boolean;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openedByPointer = useRef(false);
  const suppressNextFocus = useRef(false);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      suppressNextFocus.current = true;
      triggerRef.current?.focus();
      queueMicrotask(() => {
        suppressNextFocus.current = false;
      });
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative hidden shrink-0 md:block"
      onMouseEnter={() => {
        if (window.matchMedia("(hover: hover)").matches) {
          openedByPointer.current = true;
          setOpen(true);
        }
      }}
      onMouseLeave={() => {
        if (
          window.matchMedia("(hover: hover)").matches &&
          (openedByPointer.current ||
            !rootRef.current?.contains(document.activeElement))
        ) {
          openedByPointer.current = false;
          setOpen(false);
        }
      }}
      onPointerDown={() => {
        suppressNextFocus.current =
          !window.matchMedia("(hover: hover)").matches;
      }}
      onFocusCapture={(event) => {
        if (suppressNextFocus.current) {
          suppressNextFocus.current = false;
          return;
        }
        if (
          event.target instanceof HTMLElement &&
          event.target.matches(":focus-visible")
        )
          setOpen(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="true"
        onClick={() => {
          if (!window.matchMedia("(hover: hover)").matches)
            setOpen((value) => !value);
          suppressNextFocus.current = false;
        }}
        className={`group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm hover:shadow-violet-500/10 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
          active
            ? "bg-violet-400/10 text-violet-100"
            : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
        }`}
      >
        <Icon className="size-4 text-violet-300 transition-transform duration-200 group-hover:scale-110" />
        {label}
        <ChevronDown
          aria-hidden="true"
          className={`size-3.5 text-zinc-500 transition-transform duration-200 group-hover:text-zinc-300 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <nav
        id={id}
        aria-label={menuLabel}
        hidden={!open}
        onClick={() => {
          setOpen(false);
          suppressNextFocus.current = false;
          openedByPointer.current = false;
        }}
        className="absolute left-0 top-full z-50 w-64 rounded-xl border border-white/10 bg-[#11131c] p-2 shadow-2xl shadow-black/40"
      >
        {children}
      </nav>
    </div>
  );
}

export function DesktopCategoryNav() {
  const currentCategory = useCurrentCategory();
  const pathname = usePathname();
  const { t } = useI18n();
  const isHomeActive = currentCategory !== null;

  return (
    <DesktopDropdown
      label={t("Khám phá")}
      menuLabel={t("Nhóm anime")}
      active={
        isHomeActive || pathname === "/schedule" || pathname === "/explore"
      }
      icon={Compass}
    >
      <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        {t("Đi tới")}
      </p>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = currentCategory === item.id;
        return (
          <Link
            key={item.id}
            href={homeCategoryHref(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-150 ease-out hover:translate-x-1 ${
              isActive
                ? "bg-violet-400/10 text-violet-100"
                : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon
              className={`size-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${isActive ? item.activeColor : "text-zinc-500"}`}
            />
            {t(item.label)}
          </Link>
        );
      })}
      <Link
        href="/explore"
        aria-current={pathname === "/explore" ? "page" : undefined}
        className={
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-150 ease-out hover:translate-x-1 " +
          (pathname === "/explore"
            ? "bg-violet-400/10 text-violet-100"
            : "text-zinc-300 hover:bg-white/[0.05] hover:text-white")
        }
      >
        <ListFilter className="size-4 shrink-0 text-violet-300" />
        {t("Khám phá nâng cao")}
      </Link>
      <Link
        href="/schedule"
        aria-current={pathname === "/schedule" ? "page" : undefined}
        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-150 ease-out hover:translate-x-1 ${pathname === "/schedule" ? "bg-violet-400/10 text-violet-100" : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"}`}
      >
        <Clock3 className="size-4 shrink-0 text-sky-300" />
        {t("Lịch tuần")}
      </Link>
    </DesktopDropdown>
  );
}

const CHART_ITEMS = [
  { category: "anime", label: "Anime" },
  { category: "characters", label: "Nhân vật" },
  { category: "staff", label: "Seiyuu" },
  { category: "studios", label: "Studio" },
] as const;

export function DesktopChartsNav() {
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <DesktopDropdown
      label={t("Bảng xếp hạng")}
      menuLabel={t("Nhóm tiêu chí chính")}
      active={pathname === "/charts"}
      icon={BarChart3}
    >
      <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        {t("Khám phá bảng xếp hạng")}
      </p>
      {CHART_ITEMS.map((item) => (
        <Link
          key={item.category}
          href={`/charts?category=${item.category}`}
          className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 transition-all duration-150 ease-out hover:translate-x-1 hover:bg-white/[0.05] hover:text-white"
        >
          {t(item.label)}
        </Link>
      ))}
    </DesktopDropdown>
  );
}

export function DesktopCategoryNavFallback() {
  return (
    <div className="hidden h-10 w-28 animate-pulse rounded-lg bg-white/[0.04] md:block" />
  );
}

export function MobileCategoryNav({ onClose }: { onClose: () => void }) {
  const currentCategory = useCurrentCategory();
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <div className="space-y-3 pt-1">
      <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        {t("Khám phá")}
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentCategory === item.id;
          return (
            <Link
              key={item.id}
              href={homeCategoryHref(item.id)}
              aria-current={isActive ? "page" : undefined}
              onClick={onClose}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm transition-all cursor-pointer text-left ${
                isActive
                  ? "bg-white/10 text-white border border-white/15 font-semibold"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.05] border border-transparent font-medium"
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? item.activeColor : "text-zinc-400"
                }`}
              />
              <span>{t(item.label)}</span>
            </Link>
          );
        })}
        <Link
          href="/explore"
          aria-current={pathname === "/explore" ? "page" : undefined}
          onClick={onClose}
          className={
            "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors " +
            (pathname === "/explore"
              ? "border-violet-400/30 bg-violet-500/10 text-violet-100"
              : "border-white/[0.07] text-zinc-300 hover:bg-white/[0.05] hover:text-white")
          }
        >
          <ListFilter className="size-4 shrink-0 text-violet-300" />
          {t("Khám phá nâng cao")}
        </Link>
        <Link
          href="/schedule"
          aria-current={pathname === "/schedule" ? "page" : undefined}
          onClick={onClose}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${pathname === "/schedule" ? "border-violet-400/30 bg-violet-500/10 text-violet-100" : "border-white/[0.07] text-zinc-300 hover:bg-white/[0.05] hover:text-white"}`}
        >
          <Clock3 className="size-4 shrink-0 text-sky-300" />
          {t("Lịch tuần")}
        </Link>
      </div>
      <p className="px-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        {t("Bảng xếp hạng")}
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {CHART_ITEMS.map((item) => (
          <Link
            key={item.category}
            href={`/charts?category=${item.category}`}
            aria-current={pathname === "/charts" ? "page" : undefined}
            onClick={onClose}
            className="flex items-center gap-2 rounded-xl border border-white/[0.07] px-3.5 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            <BarChart3 className="size-4 shrink-0 text-violet-300" />
            {t(item.label)}
          </Link>
        ))}
        <Link
          href="/library"
          onClick={onClose}
          className="flex items-center gap-2 rounded-xl border border-white/[0.07] px-3.5 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-white"
        >
          <Library className="size-4 shrink-0 text-violet-300" />
          {t("Thư viện")}
        </Link>
      </div>
    </div>
  );
}
