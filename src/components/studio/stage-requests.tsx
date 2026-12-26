"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconAlertTriangle, IconCalendarEvent, IconCalendarPlus, IconCheck, IconInbox } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Line } from "@/components/ui-biib/Line";
import { IconTile, RowText } from "@/components/ui-biib/Rows";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { Textarea } from "@/components/ui-biib/Textarea";
import { formatDate, timeAgo } from "@/lib/dates";
import { createStageRequest, decideStageRequest } from "@/server/actions/studio";

type ReqType = "deadline" | "blocker";

/** Studiya: bosqich boʻyicha muddatni uzaytirish yoki muammo bildirish. */
export function StageRequestButtons({ stageId, currentDeadline }: { stageId: string; currentDeadline: string | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState<ReqType | null>(null);
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  // Yangi muddat: bugundan va joriy muddatdan keyin.
  const today = new Date().toISOString().slice(0, 10);
  const minDate = (() => {
    if (!currentDeadline) return today;
    const d = new Date(`${currentDeadline}T00:00:00`);
    d.setDate(d.getDate() + 1);
    const next = d.toISOString().slice(0, 10);
    return next > today ? next : today;
  })();

  function close() { setOpen(null); setDate(""); setMessage(""); }

  function submit() {
    if (!open) return;
    start(async () => {
      try {
        const r = await createStageRequest({ stageId, type: open, message, requestedDeadline: open === "deadline" ? date : undefined });
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("studio.requests.sent"));
        close();
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  const valid = message.trim().length >= 3 && (open !== "deadline" || !!date);

  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="glass" icon={IconAlertTriangle} onClick={() => setOpen("blocker")}>{t("studio.requests.blockerBtn")}</Button>
        <Button variant="glass" icon={IconCalendarPlus} onClick={() => setOpen("deadline")}>{t("studio.requests.deadlineBtn")}</Button>
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t(open === "deadline" ? "studio.requests.deadlineTitle" : "studio.requests.blockerTitle")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {open === "deadline" && (
              <Field id="req-date" label={t("studio.requests.newDeadline")} hint={currentDeadline ? `${t("studio.requests.currentDeadline")}: ${formatDate(currentDeadline, locale)}` : undefined} required>
                {(control) => <Input {...control} type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />}
              </Field>
            )}
            <Field id="req-msg" label={t(open === "deadline" ? "studio.requests.reasonDeadline" : "studio.requests.reasonBlocker")} required>
              {(control) => <Textarea {...control} rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </Field>
            <DialogFooter>
              <Button variant="ghost" onClick={close} disabled={pending}>{t("common.cancel")}</Button>
              <Button type="submit" loading={pending} disabled={!valid}>{t("studio.requests.send")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export type RequestItem = {
  id: string;
  projectId: string;
  projectName: string;
  stageId: string;
  stageName: string;
  type: ReqType;
  status: "pending" | "approved" | "rejected" | "resolved";
  message: string;
  requestedDeadline: string | null;
  currentDeadline: string | null;
  requestedByName: string | null;
  decisionNote: string | null;
  decidedAt: Date | string | null;
  createdAt: Date | string;
  studioName?: string | null;
};

const STATUS_TONE: Record<RequestItem["status"], StatusTone> = {
  pending: "warning",
  approved: "success",
  resolved: "success",
  rejected: "danger",
};

/** Studiya sörovlari. `canDecide`: xodim şu yerning özida qaror qiladi. */
export function StageRequestsList({
  requests,
  canDecide = false,
  showProject = false,
  linkBase,
}: {
  requests: RequestItem[];
  canDecide?: boolean;
  showProject?: boolean;
  /** Bosqiç havolasi uçun asos: "/projects" (xodim) yoki "/contractor/projects" (studiya). */
  linkBase?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();

  if (requests.length === 0) return <EmptyState compact icon={IconInbox} title={t("studio.requests.empty")} />;
  return (
    <ul className="divide-y divide-[var(--line)]">
      {requests.map((r) => {
        const head = (
          <>
            <IconTile icon={r.type === "deadline" ? IconCalendarEvent : IconAlertTriangle} />
            <RowText
              title={[t(`studio.requests.types.${r.type}`), showProject && r.projectName].filter(Boolean).join(": ")}
              sub={[showProject && r.stageName, r.studioName, r.requestedByName, timeAgo(r.createdAt, locale)].filter(Boolean).join(", ")}
              status={<Status tone={STATUS_TONE[r.status]}>{t(`studio.requests.statuses.${r.status}`)}</Status>}
            />
          </>
        );
        return (
          <li key={r.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
            {showProject && linkBase ? (
              <Link href={`${linkBase}/${r.projectId}/stages/${r.stageId}`} className="pressable flex min-w-0 items-center gap-3">{head}</Link>
            ) : (
              <div className="flex min-w-0 items-center gap-3">{head}</div>
            )}
            {r.type === "deadline" && r.requestedDeadline && (
              <Line className="font-semibold tabular-nums text-[var(--ink)]">
                {[r.currentDeadline && formatDate(r.currentDeadline, locale), formatDate(r.requestedDeadline, locale)].filter(Boolean).join(" → ")}
              </Line>
            )}
            <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{r.message}</p>
            {r.status !== "pending" && r.decisionNote && <p className="text-[var(--ink-2)] [overflow-wrap:anywhere]">{r.decisionNote}</p>}
            {canDecide && r.status === "pending" && <DecisionControls request={r} />}
          </li>
        );
      })}
    </ul>
  );
}

function DecisionControls({ request }: { request: RequestItem }) {
  const t = useTranslations();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  function decide(decision: "approved" | "rejected" | "resolved") {
    start(async () => {
      try {
        const r = await decideStageRequest({ requestId: request.id, decision, note: note.trim() || undefined });
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("studio.requests.decided"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={t("studio.requests.decisionNote")} aria-label={t("studio.requests.decisionNote")} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="glass" onClick={() => decide("rejected")} disabled={pending}>{t("studio.requests.reject")}</Button>
        <Button icon={IconCheck} onClick={() => decide(request.type === "deadline" ? "approved" : "resolved")} loading={pending}>
          {t(request.type === "deadline" ? "studio.requests.approve" : "studio.requests.resolve")}
        </Button>
      </div>
    </div>
  );
}
