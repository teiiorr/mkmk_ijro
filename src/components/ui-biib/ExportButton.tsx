import { IconDownload } from "@tabler/icons-react";
import { Button } from "./Button";

/** Faylni yuklab oliş (Excel, PDF). Telefonda faqat belgisi qoladi. API manzili til prefiksisiz: oddiy havola. */
export function ExportButton({ href, label, newTab }: { href: string; label: string; newTab?: boolean }) {
  return (
    <Button asChild variant="glass" icon={IconDownload} className="btn-compact">
      <a href={href} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}><span className="btn-text">{label}</span></a>
    </Button>
  );
}
