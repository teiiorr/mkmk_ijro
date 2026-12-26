"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconDeviceFloppy, IconPencilOff } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Button } from "@/components/ui-biib/Button";
import { Textarea } from "@/components/ui-biib/Textarea";
import { DocMarkdown } from "@/components/councils/doc-markdown";
import { formatDateTime } from "@/lib/dates";
import { localizeName } from "@/lib/names";
import { SUMMARY_MAX_LENGTH } from "@/lib/reports/weekly-brief-core";
import { saveWeeklySummary } from "@/server/actions/weekly-brief";
import { Line } from "@/components/ui-biib/Line";

/**
 * "Hafta xulosasi": direktor / oʻrinbosar / egasi uchun matn maydoni (Markdown), qolganlar
 * uchun faqat oʻqish. BIIB: ramkasiz — oyna karta ichida bevosita maydon yoki matn (ichki
 * quti yoʻq). Hafta almashganda holat `key={weekStart}` orqali yangilanadi.
 */
export function WeeklySummaryEditor({
  weekStart,
  note,
  byName,
  at,
  canEdit,
  locale,
}: {
  weekStart: string;
  note: string | null;
  byName: string | null;
  /** ISO vaqt (serverdan satr sifatida) */
  at: string | null;
  canEdit: boolean;
  locale: string;
}) {
  const t = useTranslations("staffX.weeklyBrief");
  const tc = useTranslations("common");
  const tr = useTranslations();
  const router = useRouter();
  const [value, setValue] = useState(note ?? "");
  const [pending, start] = useTransition();
  const dirty = value.trim() !== (note ?? "").trim();

  const meta =
    note && (byName || at)
      ? t("summaryUpdated", {
          name: byName ? localizeName(byName, locale) : "—",
          date: at ? formatDateTime(at, locale) : "—",
        })
      : null;

  function onSave() {
    start(async () => {
      try {
        const r = await saveWeeklySummary({ weekStart, note: value });
        if (!r.ok) { toast.error(tr(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("summarySaved"));
        router.refresh();
      } catch {
        toast.error(tc("error"));
      }
    });
  }

  return (
    <Section title={t("summary")}>
      <Card>
        {canEdit ? (
          <div className="space-y-3">
            <Textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t("summaryPlaceholder")}
              maxLength={SUMMARY_MAX_LENGTH}
              rows={5}
              disabled={pending}
              aria-label={t("summary")}
            />
            <div className="flex items-center justify-end gap-3">
              {meta && <Line className="mr-auto t-small text-[var(--ink-3)]">{meta}</Line>}
              <Button icon={IconDeviceFloppy} onClick={onSave} loading={pending} disabled={!dirty}>
                {tc("save")}
              </Button>
            </div>
          </div>
        ) : note ? (
          <div className="space-y-2">
            <div className="min-w-0 break-words">
              <DocMarkdown>{note}</DocMarkdown>
            </div>
            {meta && <Line as="p" className="t-small text-[var(--ink-3)]">{meta}</Line>}
          </div>
        ) : (
          <EmptyState compact icon={IconPencilOff} title={t("noSummary")} />
        )}
      </Card>
    </Section>
  );
}
