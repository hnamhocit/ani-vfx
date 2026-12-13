"use client";

import { useCallback, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useDetailStore } from "@/store/useDetailStore";
import { StaffProfileDrawer } from "./DetailCharactersSection";
import { PersonAvatar } from "./PersonAvatar";

const KEY_CREDITS =
  /director|original creator|series composition|screenplay|script|character design/i;
const ROLE_LABELS: Record<string, string> = {
  "chief director": "Tổng đạo diễn",
  director: "Đạo diễn",
  "assistant director": "Trợ lý đạo diễn",
  "episode director": "Đạo diễn tập phim",
  "art director": "Giám đốc mỹ thuật",
  "cg director": "Đạo diễn CG",
  "c.g. director": "Đạo diễn CG",
  "computer graphics director": "Đạo diễn CG",
  "original creator": "Tác giả nguyên tác",
  "series composition": "Biên soạn nội dung",
  "series director": "Đạo diễn series",
  screenplay: "Kịch bản",
  script: "Biên kịch",
  "character designer": "Thiết kế nhân vật",
  "character design": "Thiết kế nhân vật",
  "original character designer": "Thiết kế nhân vật gốc",
  "original character design": "Thiết kế nhân vật gốc",
  "chief animation director": "Tổng đạo diễn hoạt hình",
  "animation director": "Đạo diễn hoạt hình",
  "sound director": "Đạo diễn âm thanh",
};
const ROLE_LABEL_ENTRIES = Object.entries(ROLE_LABELS).sort(
  ([left], [right]) => right.length - left.length,
);

function localizeRole(role: string, t: (text: string) => string) {
  const normalizedRole = role
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.:,;]+$/, "")
    .toLowerCase();
  const label =
    ROLE_LABELS[normalizedRole] ??
    ROLE_LABEL_ENTRIES.find(([knownRole]) =>
      normalizedRole.includes(knownRole),
    )?.[1] ??
    role.trim();

  return t(label);
}

export function DetailProductionStaffSection() {
  const { t } = useI18n();
  const staff = useDetailStore((state) => state.productionStaff?.edges);
  const [selectedStaff, setSelectedStaff] = useState<{
    id: number;
    name: string;
    role: string;
  } | null>(null);
  const closeDrawer = useCallback(() => setSelectedStaff(null), []);
  const credits = (staff ?? [])
    .filter((credit) => KEY_CREDITS.test(credit.role))
    .slice(0, 10);

  if (credits.length === 0) return null;

  return (
    <>
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-black text-white sm:text-2xl">
            {t("Đội ngũ sản xuất")}
          </h2>
          <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
            {t("Đạo diễn, tác giả và các vai trò sản xuất chính")}
          </p>
        </div>
        <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {credits.map(({ role, node }) => {
            const name = node.name?.full || t("Chưa rõ");
            const localizedRole = localizeRole(role, t);
            return (
              <li key={`${node.id}-${role}`} className="py-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStaff({
                      id: node.id,
                      name,
                      role: localizedRole,
                    })
                  }
                  className="flex w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-violet-300"
                >
                  <PersonAvatar
                    src={node.image?.large}
                    name={name}
                    className="size-10 text-xs"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-zinc-100 hover:text-violet-200">
                      {name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-zinc-500">
                      {localizedRole}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {selectedStaff && (
        <StaffProfileDrawer
          staffId={selectedStaff.id}
          characterName={`${selectedStaff.name} · ${selectedStaff.role}`}
          profileLabel="Hồ sơ nhân sự"
          contextLabel="Đang xem thông tin sản xuất"
          onClose={closeDrawer}
        />
      )}
    </>
  );
}
