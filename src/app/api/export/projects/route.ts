import { NextRequest, NextResponse } from "next/server";
import type ExcelJS from "exceljs";
import { auth } from "@/lib/auth";
import { listProjectsForReport } from "@/server/queries/projects";
import { listProjectTypes } from "@/server/queries/stages";
import { canSeeMoney } from "@/lib/permissions/money";
import { derivedStatus, type DerivedStatus } from "@/lib/projects/progress";
import { tashkentDayKey } from "@/lib/dates";
import { APP_NAME } from "@/lib/brand";

export const runtime = "nodejs";

const COLUMNS = [
  { header: "T/r", key: "no", width: 6 },
  { header: "Film nomi", key: "name", width: 28 },
  { header: "Rejissyor", key: "directors", width: 24 },
  { header: "Studiya", key: "studios", width: 26 },
  { header: "Telefon", key: "phone", width: 20 },
  { header: "Filmning qisqacha mazmuni", key: "description", width: 60 },
  { header: "Asos", key: "basis", width: 40 },
  { header: "Talab qilinadigan mablagʻ, soʻm", key: "needed", width: 20 },
  { header: "Oʻtkazilgan, soʻm", key: "paid", width: 20 },
  { header: "Qoldiq, soʻm", key: "left", width: 20 },
  { header: "Jarayon", key: "process", width: 60 },
  { header: "Hozirgi bosqich", key: "stage", width: 26 },
  { header: "Topshirish muddati", key: "deadline", width: 16 },
  { header: "Holati", key: "status", width: 16 },
] as const;
const MONEY = ["needed", "paid", "left"] as const;
const STATUS_LABEL: Record<DerivedStatus, string> = { in_progress: "Jarayonda", not_started: "Boshlanmagan", on_hold: "Toʻxtatilgan", completed: "Yakunlangan" };
const fill = (argb: string): ExcelJS.FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

/** Loyihalar röyxati Excel'da: ustunlar va bölimlar qoğozdagi hujjatdagidek, oxirida jami. */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return new NextResponse("unauthorized", { status: 401 });
  // Hisobotda summalar bor: huquq sahifadagi Excel tugmasi bilan bir xil.
  if (!(await canSeeMoney({ id: session.user.id, email: session.user.email }))) return new NextResponse("forbidden", { status: 403 });

  const [{ default: Excel }, { applyMontserrat }] = await Promise.all([import("exceljs"), import("@/lib/excel")]);
  const param = (key: string) => req.nextUrl.searchParams.get(key) || null;
  const status = param("status");
  const today = tashkentDayKey(new Date());
  const [raw, types] = await Promise.all([listProjectsForReport({ search: param("search"), projectTypeId: param("typeId") }), listProjectTypes("uz-latn")]);
  const rows = raw
    .map((r) => {
      const derived = derivedStatus(r.progress, r.statusOverride);
      const due = r.deadline?.split(".").reverse().join("-");
      return { ...r, derived, atRisk: !!due && due < today && derived !== "completed" && derived !== "on_hold" };
    })
    .filter((r) => !status || status === "all" || (status === "at_risk" ? r.atRisk : r.derived === status));

  const wb = new Excel.Workbook();
  wb.creator = APP_NAME;
  wb.created = new Date();
  const ws = wb.addWorksheet("Loyihalar", { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ ...c }));
  const head = ws.getRow(1);
  head.height = 32;
  head.eachCell((cell) => {
    cell.fill = fill("FFEFE9DC");
    cell.font = { bold: true, size: 10 };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  let no = 0;
  const groups = [...types.map((type) => ({ id: type.id as string | null, name: type.name })), { id: null, name: "Boshqa" }];
  for (const group of groups) {
    const items = rows.filter((r) => (group.id ? r.typeId === group.id : !types.some((type) => type.id === r.typeId)));
    if (items.length === 0) continue;
    const title = ws.addRow([`${group.name} (${items.length})`]);
    ws.mergeCells(title.number, 1, title.number, COLUMNS.length);
    title.getCell(1).font = { bold: true, size: 11 };
    title.getCell(1).fill = fill("FFF7F4ED");
    title.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    for (const r of items) {
      const row = ws.addRow({
        no: ++no,
        name: r.name,
        directors: r.directors ?? "",
        studios: r.studios ?? "",
        phone: r.contactPhone ?? "",
        description: r.description ?? "",
        basis: r.legalBasis ?? "",
        needed: r.needed ?? "",
        paid: r.paid,
        left: r.needed != null ? Math.max(0, r.needed - r.paid) : "",
        process: r.currentStatus ?? "",
        stage: r.activeStage ?? "",
        deadline: r.deadline ?? "",
        status: STATUS_LABEL[r.derived],
      });
      row.alignment = { vertical: "top", wrapText: true };
    }
  }

  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const total = ws.addRow({
    name: "Jami",
    needed: sum((r) => r.needed ?? 0),
    paid: sum((r) => r.paid),
    left: sum((r) => (r.needed != null ? Math.max(0, r.needed - r.paid) : 0)),
  });
  total.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = fill("FFEFE9DC");
    cell.font = { bold: true, size: 10 };
  });
  for (const key of MONEY) {
    const column = ws.getColumn(key);
    column.numFmt = "#,##0";
    column.alignment = { horizontal: "right", vertical: "top" };
  }
  const line = { style: "thin" as const, color: { argb: "FFCFC8B8" } };
  ws.eachRow((row) => {
    for (let c = 1; c <= COLUMNS.length; c++) row.getCell(c).border = { top: line, left: line, bottom: line, right: line };
  });
  applyMontserrat(ws);

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="loyihalar-${today}.xlsx"`,
    },
  });
}
