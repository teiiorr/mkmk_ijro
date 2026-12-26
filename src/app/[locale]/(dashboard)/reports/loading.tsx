import { ReportHeader } from "@/components/staff/weekly-brief/report-header";
import { StatsSkeleton, RowsSkeleton } from "@/components/ui/page-skeleton";

/** Hisobot yuklanmoqda: sarlavha va turlari öz joyida turadi, faqat pastki qismi kutadi. */
export default function Loading() {
  return (
    <div>
      <ReportHeader />
      <div className="flex flex-col gap-8" aria-hidden>
        <StatsSkeleton />
        <RowsSkeleton />
      </div>
    </div>
  );
}
