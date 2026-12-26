"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconMessageCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FileInput } from "@/components/ui/file-input";
import { answerForAssignee } from "@/server/actions/task-edits";
import { errorMessageKey } from "./task-edit-logic";

/**
 * Topşiriq nazoratçisi uçun: ijroçi nomidan javob yozib, topşiriqni bajarilgan deb yopadi.
 * Javob ijroçining qatoriga tuşadi, kim kiritgani tarixda körinadi.
 */
export function AnswerForAssigneeDialog({ taskId, userId, name }: { taskId: string; userId: string; name: string }) {
  const t = useTranslations("staffX.taskEdit");
  const tr = useTranslations("tasks.response");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();

  function submit() {
    if (!text.trim()) return;
    const file = fileRef.current?.files?.[0] ?? null;
    start(async () => {
      try {
        const res = await answerForAssignee({ taskId, assigneeUserId: userId, responseText: text }, file);
        if (!res.ok) {
          toast.error(t(errorMessageKey(res.error), { name: res.detail ?? "" }));
          return;
        }
        toast.success(t("answeredToast"));
        setOpen(false);
        setText("");
        router.refresh();
      } catch (err) {
        toast.error(t("errors.generic"), { description: (err as Error).message });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="px-2.5 sm:px-3.5" aria-label={t("answerFor")}>
          <IconMessageCheck className="size-4 shrink-0" />
          <span className="hidden sm:inline">{t("answerFor")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="pr-10">
          <DialogTitle className="break-words">{t("answerForTitle", { name })}</DialogTitle>
          <DialogDescription>{t("answerForHint")}</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tr("placeholder")}
          rows={5}
          maxLength={5000}
          disabled={busy}
        />
        <FileInput ref={fileRef} />
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
            {tc("cancel")}
          </Button>
          <Button type="button" variant="success" onClick={submit} disabled={busy || !text.trim()}>
            {t("answerSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
