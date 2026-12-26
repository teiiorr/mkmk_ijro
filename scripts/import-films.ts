import "dotenv/config";
import { readFileSync } from "node:fs";
import { asc, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/lib/db/schema";
import { readDocxTableRows } from "../src/lib/files/docx-table";
import { parseFilmTable, studioKey, type Film, type FilmStudio } from "../src/lib/projects/film-list";
import { stageProgress } from "../src/lib/projects/progress";

/**
 * Filmlar röyxatini (Word fayli) loyihalarga ötkazadi: nomi, rejissyori, studiyasi, telefoni,
 * mazmuni, asosi, mablaği, jarayoni va muddati. Bir fayl qayta yuborilsa, bor loyihalarga
 * tegilmaydi; `--update` bilan matn va mablağ maydonlari hujjatdagiga yangilanadi.
 *
 *   pnpm db:seed:templates
 *   pnpm db:import:films "/yol/royxat.docx" [--update]
 *
 * Hozirgi bosqiç jarayon matnidan taxmin qilinadi: oxirida çiqadigan röyxatni körib çiqiş kerak.
 */
async function main() {
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const update = process.argv.includes("--update");
  if (!file) throw new Error('Faylni körsating: pnpm db:import:films "royxat.docx"');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql, { schema });

  const types = await db.select({ id: schema.projectTypes.id, code: schema.projectTypes.code, templateId: schema.projectTypes.stageTemplateId }).from(schema.projectTypes);
  const items = await db.select().from(schema.stageTemplateItems).orderBy(asc(schema.stageTemplateItems.orderIndex));
  const stagesOf = (code: string) => {
    const type = types.find((x) => x.code === code);
    return type ? items.filter((i) => i.templateId === type.templateId) : [];
  };
  const films = parseFilmTable(readDocxTableRows(readFileSync(file)), (code) => stagesOf(code).length || 6);
  if (films.length === 0) throw new Error("Jadvalda film topilmadi");
  const missing = [...new Set(films.map((f) => f.typeCode))].filter((code) => stagesOf(code).length === 0);
  if (missing.length) throw new Error(`Avval turlarni yarating (pnpm db:seed:templates): ${missing.join(", ")}`);

  const known = await db.select({ id: schema.projects.id, name: schema.projects.name }).from(schema.projects).where(isNull(schema.projects.deletedAt));
  const crew = await db.select({ projectId: schema.projectTeamMembers.projectId, fullName: schema.projectTeamMembers.fullName }).from(schema.projectTeamMembers);
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const find = (film: Film) =>
    known.find((p) => same(p.name, film.name) && (film.people.length === 0 || crew.some((m) => m.projectId === p.id && same(m.fullName, film.people[0].fullName))));

  const created: Film[] = [];
  let updated = 0;
  let skipped = 0;
  // Röyxatdagi tartib saqlansin: har bir keyingi film bir soniya keyin yaratilgandek yoziladi.
  const base = Date.now() - films.length * 1000;

  await db.transaction(async (tx) => {
    const companies = await tx.select().from(schema.externalCompanies);
    const companyIds = new Map(companies.map((c) => [studioKey(c.name), c.id]));
    const companyId = async (studio: FilmStudio) => {
      const id = companyIds.get(studio.key);
      if (id) return id;
      const [row] = await tx
        .insert(schema.externalCompanies)
        .values({ name: studio.name, contactPhone: studio.phone, contactPerson: studio.contactPerson, status: "approved", approvedAt: new Date() })
        .returning({ id: schema.externalCompanies.id });
      companyIds.set(studio.key, row.id);
      return row.id;
    };

    for (const [index, film] of films.entries()) {
      const fields = {
        description: film.description,
        legalBasis: film.legalBasis,
        contactPhone: film.contactPhone,
        contactNote: film.contactNote,
        fundingSource: film.fundingSource,
        budget: film.needed != null ? String(film.needed) : null,
        currentStatus: film.process,
        startDate: film.startDate,
        deadline: film.deadline,
      };
      const old = find(film);
      if (old) {
        if (update) {
          await tx.update(schema.projects).set({ ...fields, updatedAt: new Date() }).where(eq(schema.projects.id, old.id));
          updated++;
        } else skipped++;
        continue;
      }

      const template = stagesOf(film.typeCode);
      const stages = template.map((item, i) => ({ item, status: i < film.activeStage ? "completed" : i === film.activeStage ? "active" : "locked" }));
      const studioIds: string[] = [];
      for (const studio of film.studios) studioIds.push(await companyId(studio));
      const [project] = await tx
        .insert(schema.projects)
        .values({
          ...fields,
          name: film.name,
          type: studioIds.length ? "external" : "internal",
          projectTypeId: types.find((x) => x.code === film.typeCode)!.id,
          externalCompanyId: studioIds[0] ?? null,
          status: "in_progress",
          progressPercentage: stageProgress(stages),
          createdAt: new Date(base + index * 1000),
        })
        .returning({ id: schema.projects.id });
      if (studioIds.length) await tx.insert(schema.projectStudios).values(studioIds.map((id, i) => ({ projectId: project.id, companyId: id, orderIndex: i }))).onConflictDoNothing();
      if (film.people.length) await tx.insert(schema.projectTeamMembers).values(film.people.map((p, i) => ({ projectId: project.id, role: p.role, fullName: p.fullName, phone: p.phone, orderIndex: i })));
      const rows = await tx
        .insert(schema.projectStages)
        .values(stages.map(({ item, status }, i) => ({ projectId: project.id, templateItemId: item.id, orderIndex: i, name: item.nameUzLatn, status, plannedDeadline: i === stages.length - 1 ? film.deadline : null })))
        .returning({ id: schema.projectStages.id, orderIndex: schema.projectStages.orderIndex });
      if (film.paid) {
        await tx.insert(schema.stagePayments).values({
          stageId: rows.find((r) => r.orderIndex === film.activeStage)!.id,
          amount: String(film.paid),
          currency: "UZS",
          status: "paid",
          note: "Roʻyxatdan koʻchirildi, toʻlov sanasi koʻrsatilmagan",
        });
      }
      created.push(film);
    }
  });

  console.log(`Hujjatda ${films.length} ta film. Yaratildi: ${created.length}, yangilandi: ${updated}, tegilmadi: ${skipped}.`);
  if (created.length) {
    console.log("\nHozirgi bosqiç jarayon matnidan taxmin qilindi, tekşirib çiqing:");
    for (const film of created) console.log(`  ${film.name}: ${stagesOf(film.typeCode)[film.activeStage].nameUzLatn}`);
  }
  await sql.end();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
