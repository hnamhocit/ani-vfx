"use client";

import { CalendarClock } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";

export function AiringCountdown({
  episode,
  airingAt,
}: {
  episode: number;
  airingAt: number;
}) {
  const { t } = useI18n();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return null;

  const remainingSeconds = Math.max(
    0,
    Math.floor((airingAt * 1000 - now) / 1000),
  );
  const days = Math.floor(remainingSeconds / 86_400);
  const hours = Math.floor((remainingSeconds % 86_400) / 3_600);
  const minutes = Math.floor((remainingSeconds % 3_600) / 60);
  const time =
    days > 0
      ? t("{days} ngày {hours} giờ", { days, hours })
      : t("{hours} giờ {minutes} phút", { hours, minutes });

  return (
    <p className="flex items-center justify-center gap-2 text-xs font-medium text-emerald-200 md:justify-start">
      <CalendarClock
        aria-hidden="true"
        className="size-4 shrink-0 text-emerald-300"
      />
      <span>{t("Tập {episode} phát sóng sau {time}", { episode, time })}</span>
    </p>
  );
}
