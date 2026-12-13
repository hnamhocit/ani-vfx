"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useDetailStore } from "@/store/useDetailStore";

export function DetailPersonalNoteSection() {
  const { t } = useI18n();
  const anime = useDetailStore((state) => state.anime);
  const isHydrated = useAnimeAppStore((state) => state.isHydrated);
  const setPersonalReview = useAnimeAppStore(
    (state) => state.setPersonalReview,
  );
  const review = useAnimeAppStore((state) =>
    anime ? state.personalReviews[anime.id] : undefined,
  );
  const savedNote = review?.note ?? "";
  const animeId = anime?.id ?? null;
  const [noteDraft, setNoteDraft] = useState<{
    animeId: number | null;
    value: string;
  }>({ animeId: null, value: "" });
  const note = noteDraft.animeId === animeId ? noteDraft.value : savedNote;

  useEffect(() => {
    if (animeId === null || !isHydrated || note === savedNote) return;
    const timer = window.setTimeout(
      () => setPersonalReview(animeId, { note }),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [animeId, isHydrated, note, savedNote, setPersonalReview]);

  if (!anime) return null;

  return (
    <section className="w-full space-y-5">
      <div>
        <h2 className="text-lg font-black text-white sm:text-2xl">
          {t("Ghi chú và điểm của bạn")}
        </h2>
        <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
          {t("Ghi chú này chỉ lưu trên thiết bị hiện tại")}
        </p>
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(17rem,0.9fr)_minmax(0,1.1fr)] md:gap-8 lg:grid-cols-[minmax(20rem,1fr)_minmax(0,1.35fr)]">
        <div>
          <p className="mb-2 text-xs font-semibold text-zinc-400">
            {t("Điểm của bạn (1–10)")}
          </p>
          <div className="grid w-full max-w-[30rem] grid-cols-10 gap-1 sm:gap-1.5">
            {Array.from({ length: 10 }, (_, index) => index + 1).map(
              (rating) => {
                const selected = review?.rating === rating;
                return (
                  <button
                    key={rating}
                    type="button"
                    disabled={!isHydrated}
                    aria-label={`${rating} / 10`}
                    aria-pressed={selected}
                    onClick={() =>
                      setPersonalReview(anime.id, {
                        rating: selected ? null : rating,
                      })
                    }
                    className={
                      "flex aspect-square min-w-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50 " +
                      (selected
                        ? "bg-violet-400/20 text-violet-100 ring-1 ring-violet-300/40"
                        : "bg-white/[0.035] text-zinc-400 hover:bg-white/[0.08] hover:text-white")
                    }
                  >
                    {rating}
                  </button>
                );
              },
            )}
          </div>
        </div>
        <label className="block">
          <span className="mb-2 block text-xs font-semibold text-zinc-400">
            {t("Ghi chú cá nhân")}
          </span>
          <textarea
            value={note}
            maxLength={500}
            disabled={!isHydrated}
            onChange={(event) =>
              setNoteDraft({
                animeId: anime.id,
                value: event.currentTarget.value,
              })
            }
            onBlur={() => {
              if (isHydrated && note !== savedNote)
                setPersonalReview(anime.id, { note });
            }}
            placeholder={t("Viết vài dòng để nhớ cảm nhận của bạn...")}
            className="min-h-32 w-full resize-y border border-white/10 bg-white/[0.035] px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400/60 focus:outline-none disabled:opacity-50"
          />
          <span className="mt-1 block text-right text-[11px] text-zinc-600">
            {note.length}/500
          </span>
        </label>
      </div>
    </section>
  );
}
