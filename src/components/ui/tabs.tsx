"use client";
import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { centerActive } from "@/lib/center-active";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

/** Sahifa içidagi böliş. Körinişi Segmented bilan bir xil (ui.css, `.segmented`). */
export function TabsList({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const show = () => centerActive(box, '[data-state="active"]');
    show();
    const watch = new MutationObserver(show);
    watch.observe(box, { subtree: true, attributeFilter: ["data-state"] });
    return () => watch.disconnect();
  }, []);
  return <TabsPrimitive.List ref={ref} className={cn("segmented", className)} {...p} />;
}

export function TabsTrigger({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return <TabsPrimitive.Trigger className={cn("segment", className)} {...p} />;
}

export function TabsContent({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("mt-4", className)} {...p} />;
}
