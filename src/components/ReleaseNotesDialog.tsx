"use client";

import { Check, Sparkles, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  RELEASE_NOTES_VERSION,
  releaseNotesMarkdown,
} from "@/content/release-notes";
import { useI18n } from "@/i18n/LocaleProvider";

const STORAGE_KEY = "ani-vfx-release-notes-seen";
const ReleaseNotesMarkdown = lazy(() => import("./ReleaseNotesMarkdown"));

export function ReleaseNotesDialog() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dismissedRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!pathname || pathname === "/callback" || dismissedRef.current) return;

    try {
      if (window.localStorage.getItem(STORAGE_KEY) === RELEASE_NOTES_VERSION) {
        return;
      }
    } catch {
      // Keep showing the release note when browser storage is unavailable.
    }

    setIsOpen(true);
  }, [pathname]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const dismiss = () => {
    dismissedRef.current = true;
    try {
      window.localStorage.setItem(STORAGE_KEY, RELEASE_NOTES_VERSION);
    } catch {
      // The in-memory flag prevents another prompt during this visit.
    }
    setIsOpen(false);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="release-notes-title"
      onClose={dismiss}
      className="m-auto max-h-[min(82dvh,760px)] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-xl border border-white/10 bg-[#10121a] p-0 text-zinc-100 shadow-2xl shadow-black/60 backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:rounded-2xl"
    >
      <div className="flex max-h-[min(82dvh,760px)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Sparkles aria-hidden="true" className="size-3.5" />
              {t("Phiên bản mới")}
              <span aria-hidden="true">·</span>
              {locale === "vi" ? "13/12/2026" : "Dec 13, 2026"}
            </p>
            <h2
              id="release-notes-title"
              className="text-lg font-bold text-white sm:text-xl"
            >
              {t("Điểm mới trên AniVFX")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t("Đóng")}
            className="shrink-0 rounded-md p-2 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-violet-300"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="min-h-0 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5">
          {isOpen && (
            <Suspense
              fallback={
                <p className="text-sm text-zinc-400">
                  {t("Đang tải dữ liệu...")}
                </p>
              }
            >
              <ReleaseNotesMarkdown markdown={releaseNotesMarkdown[locale]} />
            </Suspense>
          )}
        </div>

        <footer className="flex justify-end border-t border-white/[0.08] px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
          >
            <Check aria-hidden="true" className="size-4" />
            {t("Đã hiểu")}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
