import type { Metadata } from "next";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Texnik ishlar: ${APP_NAME}`, robots: { index: false } };

// Texnik rejim sahifasi — egadan boshqa hamma shu yerga yoʻnaltiriladi (dashboard/contractor
// layout'larida). Hech qanday navigatsiya/autentifikatsiya talab qilinmaydi (public).
export default function TexnikPage() {
  return <MaintenanceScreen appName={APP_NAME} />;
}
