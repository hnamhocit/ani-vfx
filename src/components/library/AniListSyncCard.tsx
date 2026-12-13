"use client";

import { Check, Link2, LogOut, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useUserStore } from "@/store/useUserStore";

interface AniListStatus {
  connected: boolean;
  configured: boolean;
  expired?: boolean;
  unavailable?: boolean;
  user?: {
    id: number;
    name: string;
    avatar?: { medium?: string | null } | null;
  };
}

export function AniListSyncCard() {
  const { t } = useI18n();
  const syncToAniList = useUserStore((state) => state.syncToAniList);
  const setSyncToAniList = useUserStore((state) => state.setSyncToAniList);
  const [status, setStatus] = useState<AniListStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/anilist/status", {
        cache: "no-store",
      });
      if (response.ok) setStatus((await response.json()) as AniListStatus);
      else setStatus({ connected: false, configured: true, unavailable: true });
    } catch {
      setStatus({ connected: false, configured: true, unavailable: true });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const disconnect = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/anilist/status", { method: "DELETE" });
      setStatus((current) =>
        current ? { ...current, connected: false, user: undefined } : current,
      );
      setSyncToAniList(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <section className="flex flex-col gap-3 border-y border-white/[0.07] py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {status?.connected && status.user?.avatar?.medium ? (
            <img
              src={status.user.avatar.medium}
              alt=""
              className="size-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.04] text-zinc-400">
              <Link2 className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm font-semibold text-white">
                {t("Đồng bộ AniList")}
              </h2>
              {status?.connected && status.user && (
                <span className="inline-flex min-w-0 items-center gap-1 text-xs text-zinc-400">
                  <Check className="size-3 text-emerald-400" />
                  <span className="truncate">{status.user.name}</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              {t("Cập nhật tiến độ AniList khi bạn xem xong một tập.")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {status?.connected && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.04]">
              <input
                type="checkbox"
                checked={syncToAniList}
                onChange={(event) => setSyncToAniList(event.target.checked)}
                className="size-3.5 accent-violet-500"
              />
              {t("Tự đồng bộ tiến độ")}
            </label>
          )}
          {status?.unavailable ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void refresh()}
              className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 transition-colors hover:bg-white/[0.06] disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
              {t("Thử kiểm tra lại")}
            </button>
          ) : status?.connected ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void disconnect()}
              className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
            >
              <LogOut className="size-3.5" />
              {t("Ngắt kết nối")}
            </button>
          ) : status?.configured === false ? (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-500"
            >
              <Link2 className="size-3.5" />
              {t("Chưa cấu hình AniList")}
            </button>
          ) : (
            <a
              href="/api/auth/anilist/start"
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.1]"
            >
              <Link2 className="size-3.5" />
              {t("Kết nối AniList")}
            </a>
          )}
          {busy && !status?.unavailable && (
            <RefreshCw
              aria-label={t("Đang cập nhật...")}
              className="size-3.5 animate-spin text-zinc-500"
            />
          )}
        </div>
      </section>

      {status?.configured === false && (
        <p className="px-3 text-xs text-amber-300">
          {t(
            "Quản trị viên cần cấu hình ANILIST_CLIENT_ID và ANILIST_CLIENT_SECRET.",
          )}
        </p>
      )}
      {status?.expired && (
        <p className="px-3 text-xs text-amber-300">
          {t("Phiên AniList đã hết hạn. Hãy kết nối lại để tiếp tục đồng bộ.")}
        </p>
      )}
      {status?.unavailable && (
        <p className="px-3 text-xs text-amber-300">
          {t("Không thể kiểm tra kết nối AniList ngay lúc này.")}
        </p>
      )}
    </div>
  );
}
