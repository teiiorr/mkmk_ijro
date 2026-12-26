"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui-biib/Button";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Oyna. Telefonda pastdan çiqadigan varaq (boş barmoqqa yaqin, butun kenglik), kompyuterda
 * markazdagi oyna. Joylaşuv va ölçam `.dialog-panel` da, harakat src/styles/motion.css da.
 */
export const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { closeClassName?: string }
>(({ className, closeClassName, children, onOpenAutoFocus, ...props }, ref) => {
  const t = useTranslations("common");
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-dialog-overlay="" className="fixed inset-0 z-overlay bg-[var(--scrim)]" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn("dialog-panel", className)}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event);
          // Telefonda birinçi maydonga fokus tuşsa klaviatura darhol çiqib, oynani sakratadi.
          // Şuning uçun fokus oynaning özida qoladi: odam avval öqiydi, keyin yozadi.
          if (!event.defaultPrevented && window.matchMedia("(pointer: coarse)").matches) {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus({ preventScroll: true });
          }
        }}
        {...props}
      >
        {children}
        <DialogPrimitive.Close asChild>
          <Button iconOnly variant="ghost" icon={IconX} aria-label={t("close")} className={cn("dialog-close", closeClassName)} />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
DialogContent.displayName = "DialogContent";

export function DialogHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5 pr-11", className)} {...p} />;
}
export const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...p }, ref) => (
  <DialogPrimitive.Title ref={ref} className={cn("t-h3 text-[var(--ink)]", className)} {...p} />
));
DialogTitle.displayName = "DialogTitle";
export const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...p }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("t-small text-[var(--ink-2)]", className)} {...p} />
));
DialogDescription.displayName = "DialogDescription";
/** Tugmalar öngda, bitta qatorda (telefonda ham): asosiysi eng öngda, "Bekor qiliş" uning çapida. */
export function DialogFooter({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-wrap items-center justify-end gap-2 pt-1", className)} {...p} />;
}
