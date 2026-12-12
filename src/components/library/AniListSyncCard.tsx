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
    <section className="rounded-2xl border border-white/10 bg-[#11131c] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-semibold text-white">{t("Đồng bộ AniList")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">
            {t("Cập nhật tiến độ AniList khi bạn xem xong một tập.")}
          </p>
        </div>
        {status?.unavailable ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void refresh()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
            {t("Thử kiểm tra lại")}
          </button>
        ) : status?.connected ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void disconnect()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50"
          >
            <LogOut className="size-4" />
            {t("Ngắt kết nối")}
          </button>
        ) : status?.configured === false ? (
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-500"
          >
            <Link2 className="size-4" />
            {t("Chưa cấu hình AniList")}
          </button>
        ) : (
          <a
            href="/api/auth/anilist/start"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500"
          >
            <Link2 className="size-4" />
            {t("Kết nối AniList")}
          </a>
        )}
      </div>

      {status?.connected && status.user && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.035] p-3">
          {status.user.avatar?.medium && (
            <img
              src={status.user.avatar.medium}
              alt=""
              className="size-9 rounded-full object-cover"
            />
          )}
          <p className="min-w-0 flex-1 truncate text-sm text-zinc-200">
            {t("Đã kết nối với")}{" "}
            <span className="font-semibold">{status.user.name}</span>
          </p>
          <Check className="size-4 text-emerald-400" />
        </div>
      )}

      {status?.configured === false && (
        <p className="mt-3 text-xs text-amber-300">
          {t(
            "Quản trị viên cần cấu hình ANILIST_CLIENT_ID và ANILIST_CLIENT_SECRET.",
          )}
        </p>
      )}
      {status?.expired && (
        <p className="mt-3 text-xs text-amber-300">
          {t("Phiên AniList đã hết hạn. Hãy kết nối lại để tiếp tục đồng bộ.")}
        </p>
      )}
      {status?.unavailable && (
        <p className="mt-3 text-xs text-amber-300">
          {t("Không thể kiểm tra kết nối AniList ngay lúc này.")}
        </p>
      )}

      {status?.connected && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 border-t border-white/[0.07] pt-4 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={syncToAniList}
            onChange={(event) => setSyncToAniList(event.target.checked)}
            className="mt-0.5 size-4 accent-violet-500"
          />
          <span>
            <span className="block font-medium text-white">
              {t("Tự đồng bộ tiến độ")}
            </span>
            <span className="mt-1 block text-xs text-zinc-500">
              {t(
                "Chỉ gửi tập đã xem xong; tiến độ AniList hiện có sẽ không bị giảm.",
              )}
            </span>
          </span>
        </label>
      )}
      {busy && (
        <RefreshCw
          aria-label={t("Đang cập nhật...")}
          className="mt-3 size-3.5 animate-spin text-zinc-500"
        />
      )}
    </section>
  );
}
