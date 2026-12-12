"use client";

import { ExternalLink, Mic, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import { useI18n } from "@/i18n/LocaleProvider";
import { useDetailStore } from "@/store/useDetailStore";
import type { AniListStaffProfile } from "@/types/anilist";
import { PersonAvatar } from "./PersonAvatar";

type CastFilter = "main" | "all";

export function StaffProfileDrawer({
  staffId,
  characterName,
  onClose,
  profileLabel,
  contextLabel,
}: {
  staffId: number;
  characterName: string;
  onClose: () => void;
  profileLabel?: string;
  contextLabel?: string;
}) {
  const { t } = useI18n();
  const [profile, setProfile] = useState<AniListStaffProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<"not-found" | "unavailable" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/anilist/staff/${staffId}`, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) {
          setError("not-found");
          return null;
        }
        if (!response.ok) throw new Error("Profile unavailable");
        return (await response.json()) as { data: AniListStaffProfile };
      })
      .then((result) => {
        if (result) setProfile(result.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("unavailable");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [staffId, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex h-[100dvh] justify-end bg-black/55 animate-[staff-backdrop-in_140ms_ease-out]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t(profileLabel || "Xem hồ sơ Seiyuu")}
        className="h-[100dvh] w-full max-w-lg overflow-y-auto overscroll-contain border-l border-white/10 bg-[#10121a] px-5 pb-8 pt-5 shadow-2xl motion-safe:animate-[staff-drawer-in_160ms_cubic-bezier(0.2,0.8,0.2,1)] sm:px-7"
      >
        <div className="mb-5 flex items-center justify-between">
          <p className="text-sm font-semibold text-zinc-400">
            {t(profileLabel || "Hồ sơ diễn viên lồng tiếng")}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-300"
            aria-label={t("Đóng")}
          >
            <X className="size-4" />
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-4" aria-live="polite">
            <div className="h-24 animate-pulse bg-white/5" />
            <p className="text-sm text-zinc-400">{t("Đang tải hồ sơ...")}</p>
          </div>
        ) : error || !profile ? (
          <p role="alert" className="text-sm text-zinc-400">
            {error === "not-found"
              ? t(
                  profileLabel === "Hồ sơ nhân sự"
                    ? "Không tìm thấy hồ sơ nhân sự."
                    : "Không tìm thấy hồ sơ Seiyuu.",
                )
              : t(
                  profileLabel === "Hồ sơ nhân sự"
                    ? "Không thể tải hồ sơ nhân sự. Thử lại sau."
                    : "Không thể tải hồ sơ Seiyuu. Thử lại sau.",
                )}
          </p>
        ) : (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <PersonAvatar
                src={profile.image?.large}
                name={profile.name?.full || "Unknown"}
                className="size-24 text-2xl"
              />
              <div className="min-w-0 pt-1">
                <h3 className="text-xl font-bold text-white">
                  {profile.name?.full || "Unknown"}
                </h3>
                {profile.name?.native && (
                  <p className="mt-1 text-sm text-zinc-400">
                    {profile.name.native}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                  {profile.languageV2 && <span>{profile.languageV2}</span>}
                  {profile.primaryOccupations?.map((occupation) => (
                    <span key={occupation}>{occupation}</span>
                  ))}
                  {profile.yearsActive?.length ? (
                    <span>
                      {profile.yearsActive[0]}–{profile.yearsActive.at(-1)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <p className="border-l-2 border-violet-400/70 pl-3 text-xs text-zinc-500">
              {t(contextLabel || "Đang xem hồ sơ qua nhân vật")}:{" "}
              {characterName}
            </p>

            {profile.description && (
              <div className="space-y-3 text-sm leading-7 text-zinc-300 [&_a]:text-violet-300 [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-violet-200 [&_blockquote]:border-l-2 [&_blockquote]:border-white/15 [&_blockquote]:pl-4 [&_code]:rounded [&_code]:bg-white/[0.07] [&_code]:px-1 [&_code]:py-0.5 [&_h2]:mt-5 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-white [&_h3]:mt-4 [&_h3]:font-semibold [&_h3]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:mb-3 [&_strong]:font-semibold [&_strong]:text-zinc-100 [&_ul]:space-y-1">
                <ReactMarkdown
                  components={{
                    a: ({ href, children }) => (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ),
                  }}
                >
                  {profile.description}
                </ReactMarkdown>
              </div>
            )}

            <section>
              <h4 className="mb-3 text-sm font-semibold text-white">
                {t("Tác phẩm anime nổi bật")}
              </h4>
              <div className="space-y-1">
                {profile.staffMedia?.edges?.map(({ node, staffRole }) => (
                  <Link
                    key={node.id}
                    href={`/anime/${node.id}`}
                    className="flex items-center gap-3 py-2.5 hover:bg-white/[0.035]"
                  >
                    {node.coverImage?.large && (
                      <img
                        src={node.coverImage.large}
                        alt=""
                        className="size-12 shrink-0 object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-zinc-100">
                        {node.title?.english || node.title?.romaji || "Unknown"}
                      </span>
                      {staffRole && (
                        <span className="mt-1 block truncate text-xs text-zinc-500">
                          {staffRole}
                        </span>
                      )}
                    </span>
                    {node.seasonYear && (
                      <span className="text-xs text-zinc-500">
                        {node.seasonYear}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>

            <a
              href={profile.siteUrl || `https://anilist.co/staff/${profile.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-violet-300 hover:text-violet-200"
            >
              {t("Mở hồ sơ AniList")}
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          </div>
        )}
      </aside>
    </div>,
    document.body,
  );
}

export function DetailCharactersSection() {
  const characters = useDetailStore((state) => state.characters);
  const [filter, setFilter] = useState<CastFilter>("main");
  const [selectedStaff, setSelectedStaff] = useState<{
    id: number;
    characterName: string;
  } | null>(null);
  const { t } = useI18n();
  const closeStaffDrawer = useCallback(() => setSelectedStaff(null), []);

  const edges = characters?.edges ?? [];
  const visibleEdges =
    filter === "main" ? edges.filter((edge) => edge.role === "MAIN") : edges;
  if (edges.length === 0) return null;

  return (
    <>
      <section className="space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-black text-white sm:text-2xl md:text-3xl">
              <Sparkles className="size-5 shrink-0 text-violet-400 sm:size-7" />
              <span>{t("Nhân vật & Diễn viên lồng tiếng")}</span>
            </h2>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              {t("Dàn nhân vật nổi bật cùng Seiyuu lồng tiếng gốc")}
            </p>
          </div>
          <fieldset
            className="flex w-fit items-center gap-1 border-b border-white/10"
            aria-label={t("Lọc nhân vật")}
          >
            {(
              [
                ["main", "Nhân vật chính"],
                ["all", "Tất cả nhân vật"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${filter === value ? "border-violet-400 text-violet-200" : "border-transparent text-zinc-500 hover:text-zinc-200"}`}
              >
                {t(label)}
              </button>
            ))}
          </fieldset>
        </div>

        <div className="space-y-1.5">
          {visibleEdges.slice(0, 12).map((edge) => {
            const character = edge.node;
            const characterName = character.name?.full || "Unknown";
            const voiceActor =
              edge.voiceActors?.find(
                (actor) => actor.languageV2 === "Japanese",
              ) || edge.voiceActors?.[0];
            const roleLabel =
              edge.role === "MAIN"
                ? t("Nhân vật chính")
                : edge.role === "SUPPORTING"
                  ? t("Nhân vật phụ")
                  : edge.role;

            return (
              <div
                key={`${character.id}-${voiceActor?.id ?? "no-staff"}`}
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 py-1.5 sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <PersonAvatar
                    src={character.image?.large}
                    name={characterName}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-100">
                      {characterName}
                    </p>
                    <span className="text-xs text-zinc-500">{roleLabel}</span>
                  </div>
                </div>

                <Mic aria-hidden="true" className="size-4 text-zinc-600" />

                {voiceActor ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStaff({
                        id: voiceActor.id,
                        characterName,
                      })
                    }
                    className="flex min-w-0 items-center justify-end gap-2 text-right focus-visible:outline-2 focus-visible:outline-violet-300"
                    aria-label={`${t("Xem hồ sơ Seiyuu")}: ${voiceActor.name?.full || "Unknown"}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-zinc-100 hover:text-violet-200">
                        {voiceActor.name?.full || "Unknown"}
                      </span>
                      <span className="text-xs text-zinc-500">
                        {voiceActor.languageV2 || "Japanese"}
                      </span>
                    </span>
                    <PersonAvatar
                      src={voiceActor.image?.large}
                      name={voiceActor.name?.full || "Unknown"}
                    />
                  </button>
                ) : (
                  <span className="text-right text-xs text-zinc-500">
                    {t("Chưa rõ Seiyuu")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {selectedStaff && (
        <StaffProfileDrawer
          staffId={selectedStaff.id}
          characterName={selectedStaff.characterName}
          onClose={closeStaffDrawer}
        />
      )}
    </>
  );
}
