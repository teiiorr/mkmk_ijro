"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MoneyField } from "@/components/ui/money-field";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { Textarea } from "@/components/ui-biib/Textarea";
import { shortName } from "@/lib/names";
import { updateStage } from "@/server/actions/stages";

type Person = { id: string; fullName: string };
type Stage = {
  id: string;
  name: string;
  plannedStartDate: string | null;
  plannedDeadline: string | null;
  plannedAmount: number | null;
  contractNumber: string;
  responsibleUserId?: string | null;
};

export function EditStageDialog({ stage, users = [] }: { stage: Stage; users?: Person[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(stage.name);
  const [startDate, setStartDate] = useState(stage.plannedStartDate ?? "");
  const [deadline, setDeadline] = useState(stage.plannedDeadline ?? "");
  const [deadlineReason, setDeadlineReason] = useState("");
  const [amount, setAmount] = useState(stage.plannedAmount != null ? String(stage.plannedAmount) : "");
  const [contractNumber, setContractNumber] = useState(stage.contractNumber ?? "1");
  const [responsibleId, setResponsibleId] = useState(stage.responsibleUserId ?? "");
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 1) { setError(t("projects.fields.nameRequired")); return; }
    if (deadline && startDate && deadline < startDate) { setError(t("projects.editStage.dateOrder")); return; }
    start(async () => {
      try {
        const res = await updateStage(stage.id, {
          name: name.trim(),
          plannedStartDate: startDate || null,
          plannedDeadline: deadline || null,
          plannedAmount: amount ? Number(amount) : null,
          contractNumber: contractNumber.trim() || "1",
          responsibleUserId: responsibleId || null,
          deadlineChangeReason: deadlineReason.trim() || null,
        });
        if (!res.ok) { setError(t(`common.actionErrors.${res.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
        setDeadlineReason("");
        setOpen(false);
        router.refresh();
      } catch {
        setError(t("common.error"));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button icon={IconPencil} className="btn-compact">
          <span className="btn-text">{t("projects.editStage.button")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("projects.editStage.title")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <Field id="es-name" label={t("projects.editStage.stageName")} required>
            {(control) => <Input {...control} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field id="es-responsible" label={t("projects.fields.responsible")}>
            {(control) => (
              <NativeSelect {...control} value={responsibleId} onChange={(e) => setResponsibleId(e.target.value)}>
                <option value="">{t("common.notSpecified")}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{shortName(u.fullName)}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="es-start" label={t("projects.editStage.startDate")} className="min-w-0">
              {(control) => <Input {...control} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />}
            </Field>
            <Field id="es-end" label={t("projects.editStage.endDate")} className="min-w-0">
              {(control) => <Input {...control} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}
            </Field>
          </div>
          {deadline !== (stage.plannedDeadline ?? "") && (
            <Field id="es-deadline-reason" label={t("staffX.deadlineSlippage.reasonLabel")}>
              {(control) => <Textarea {...control} value={deadlineReason} onChange={(e) => setDeadlineReason(e.target.value)} maxLength={1000} rows={2} />}
            </Field>
          )}
          <MoneyField id="es-amount" label={t("projects.editStage.budget")} value={amount} onValueChange={setAmount} />
          <Field id="es-contract" label={t("projects.fields.contractNumber")}>
            {(control) => <Input {...control} value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} maxLength={50} />}
          </Field>
          <FormMessage id="es-error" tone="error">{error}</FormMessage>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>{t("common.cancel")}</Button>
            <Button type="submit" loading={pending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
