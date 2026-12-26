import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { listTasks, countTasks } from "@/server/queries/tasks";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui-biib/Button";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Segmented, type SegmentedItem } from "@/components/ui-biib/Segmented";
import { TasksViewSwitcher } from "@/components/tasks/tasks-view-switcher";
import { TasksSearch } from "@/components/tasks/tasks-search";
import { TasksOverflowMenu } from "@/components/tasks/tasks-overflow-menu";
import { IconPlus as Plus } from "@tabler/icons-react";
import { parseTake, sliceWindow, loadMoreHref } from "@/lib/pagination";

type Scope = "mine" | "given";
type StatusTab = "all" | "unseen" | "in_progress" | "under_review" | "completed";

const SCROLL = "max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const me = session.user;
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const canCreate = me.position !== "kontragent"; // oçiq tayinlaş: har qanday içki xodim vazifa yaratişi mumkin
  const scope = ((get("scope") as Scope | undefined) ?? "mine") as Scope;
  const tab = ((get("tab") as StatusTab | undefined) ?? "all") as StatusTab;
  const q = get("q");

  const base = { actorId: me.id, actorPosition: me.position, actorDepartmentId: me.departmentId, search: q };
  // Load-more oynasi: bitta ortiq qator soʻrab, "yana bormi" ni aniqlaymiz.
  const take = parseTake(sp.take);
  const [rawScoped, givenCount, mineCount] = await Promise.all([
    listTasks({ ...base, scope, take: take + 1 }),
    countTasks({ ...base, scope: "given" }),
    countTasks({ ...base, scope: "mine" }),
  ]);
  const { items: scopedTasks, hasMore } = sliceWindow(rawScoped, take);

  // Har bir oçiq topşiriq bitta tabda: hali oçilmagani "Koʻrilmagan", oçilgani "Bajarilmoqda".
  const OPEN = ["todo", "in_progress", "rejected"];
  const tabOf = (x: (typeof scopedTasks)[number]): Exclude<StatusTab, "all"> =>
    OPEN.includes(x.status) ? (x.seen ? "in_progress" : "unseen") : x.status === "under_review" ? "under_review" : "completed";
  const filtered = tab === "all" ? scopedTasks : scopedTasks.filter((x) => tabOf(x) === tab);
  const countOf = (k: Exclude<StatusTab, "all">) => scopedTasks.filter((x) => tabOf(x) === k).length;
  const counts = {
    all: scopedTasks.length,
    unseen: countOf("unseen"),
    in_progress: countOf("in_progress"),
    under_review: countOf("under_review"),
    completed: countOf("completed"),
  };

  // Sarhisob — plita/kapsula emas, yorliq yonidagi xotirjam matn.
  const withCount = (label: string, n: number): SegmentedItem["label"] => (
    <>
      {label}
      <span className="t-micro tabular-nums text-[var(--ink-3)]">{n}</span>
    </>
  );

  const qSuffix = q ? `&q=${encodeURIComponent(q)}` : "";
  const scopeItems: SegmentedItem[] = [
    { href: `/tasks?scope=mine${qSuffix}`, active: scope === "mine", label: withCount(t("tasks.scope.mine"), mineCount) },
    { href: `/tasks?scope=given${qSuffix}`, active: scope === "given", label: withCount(t("tasks.scope.given"), givenCount) },
  ];
  const statusItems: SegmentedItem[] = [
    { href: `/tasks?scope=${scope}&tab=all${qSuffix}`, active: tab === "all", label: withCount(t("common.all"), counts.all) },
    { href: `/tasks?scope=${scope}&tab=unseen${qSuffix}`, active: tab === "unseen", label: withCount(t("tasks.state.unseen"), counts.unseen) },
    { href: `/tasks?scope=${scope}&tab=in_progress${qSuffix}`, active: tab === "in_progress", label: withCount(t("status.in_progress"), counts.in_progress) },
    { href: `/tasks?scope=${scope}&tab=under_review${qSuffix}`, active: tab === "under_review", label: withCount(t("status.under_review"), counts.under_review) },
    { href: `/tasks?scope=${scope}&tab=completed${qSuffix}`, active: tab === "completed", label: withCount(t("status.completed"), counts.completed) },
  ];

  return (
    <div>
      <PageHeader
        title={t("tasks.pageTitle")}
        actions={
          <>
            {canCreate && (
              <Button asChild variant="primary" size="40" icon={Plus}>
                <Link href="/tasks/new">{t("tasks.newTitle")}</Link>
              </Button>
            )}
            <TasksOverflowMenu scope={scope} />
          </>
        }
        tools={
          <div className={SCROLL}>
            <Segmented items={scopeItems} />
          </div>
        }
      />

      <div className="flex min-w-0 flex-col gap-5">
        <TasksViewSwitcher
          tasks={filtered}
          selectable
          toolbarStart={
            <div className={SCROLL}>
              <Segmented items={statusItems} />
            </div>
          }
          toolbarEnd={<TasksSearch />}
        />

        {hasMore && (
          <div className="flex justify-center pt-1">
            <Button asChild variant="glass" size="40">
              <a href={loadMoreHref(sp, take)}>{t("common.loadMore")}</a>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
