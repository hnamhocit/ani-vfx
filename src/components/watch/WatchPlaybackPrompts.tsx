import { Clock, FastForward, Play, RotateCcw, X } from "lucide-react";
import { useI18n } from "@/i18n/LocaleProvider";
import { formatTime } from "@/utils/date-time";

export function WatchResumePrompt({
  resumeTime,
  onResume,
  onDismiss,
}: {
  resumeTime: number;
  onResume: () => void;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="absolute top-3 left-3 right-3 sm:right-auto z-30 sm:max-w-sm p-3 rounded-2xl bg-black/85 backdrop-blur-md border border-purple-500/50 shadow-2xl flex items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        <p className="text-xs font-bold text-white flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span className="truncate">
            {t("Đã xem đến")} {formatTime(resumeTime)}
          </span>
        </p>
        <p className="text-[11px] text-zinc-400 truncate">
          {t("Nhấn để tiếp tục đoạn đang xem")}
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onResume}
          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1 cursor-pointer"
        >
          <FastForward className="w-3 h-3" />
          <span>{t("Tua đến")}</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-xl text-zinc-400 hover:text-white transition cursor-pointer"
          aria-label={t("Bỏ qua")}
          title={t("Bỏ qua")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function WatchNextEpisodePrompt({
  seconds,
  displayTitle,
  currentEpisode,
  onPlayNext,
  onCancel,
  onReplay,
}: {
  seconds: number;
  displayTitle: string;
  currentEpisode: number;
  onPlayNext: () => void;
  onCancel: () => void;
  onReplay: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="absolute inset-0 z-40 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-2 sm:p-6 text-center gap-1 sm:gap-4 select-none">
      <div className="relative size-10 sm:size-20 rounded-full border-4 border-purple-500/30 flex items-center justify-center">
        <span className="text-xl sm:text-4xl font-black text-white font-heading">
          {seconds}
        </span>
        <div className="absolute inset-0 rounded-full border-4 border-emerald-400 border-t-transparent motion-safe:animate-spin" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base sm:text-xl font-black text-white">
          {t("Tập tiếp theo tự động phát sau {seconds}s...", { seconds })}
        </h3>
        <p className="text-xs sm:text-sm text-purple-300 font-semibold truncate">
          {displayTitle} - {t("Tập")} {currentEpisode + 1}
        </p>
      </div>
      <div className="flex items-center gap-2.5 flex-wrap justify-center ">
        <button
          type="button"
          onClick={onPlayNext}
          className="px-3 py-1.5 sm:px-5 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-lg transition cursor-pointer flex items-center gap-1.5"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>{t("Phát ngay")}</span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
        >
          {t("Hủy tự phát")}
        </button>
        <button
          type="button"
          onClick={onReplay}
          className="px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-[#1b1e32] hover:bg-[#242940] text-purple-300 hover:text-white font-semibold text-xs sm:text-sm transition cursor-pointer flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t("Xem lại")}</span>
        </button>
      </div>
    </div>
  );
}

export function WatchNextEpisodeHint({
  episode,
  autoPlay,
  onPlayNext,
}: {
  episode: number;
  autoPlay: boolean;
  onPlayNext: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="absolute right-2 top-9 z-30 flex flex-col items-end gap-1 sm:right-4 sm:top-14">
      {autoPlay && (
        <span className="rounded bg-black/80 px-2 py-0.5 text-[10px] font-medium text-zinc-100 sm:text-xs">
          {t("Sắp phát tập tiếp theo")}
        </span>
      )}
      <button
        type="button"
        onClick={onPlayNext}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-950/90 px-3 text-xs font-bold text-white ring-1 ring-white/25 hover:bg-purple-700 sm:text-sm"
      >
        <FastForward aria-hidden="true" className="size-4" />
        {t("Tập tiếp theo · Tập {episode}", { episode })}
      </button>
    </div>
  );
}
