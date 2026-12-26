import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { externalCompanies } from "@/lib/db/schema";
import { acceptNda } from "@/server/actions/projects";
import { IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";

export default async function NdaPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  if (session.user.position !== "kontragent") redirect("/dashboard");
  const c = await db.select().from(externalCompanies).where(eq(externalCompanies.contactEmail, session.user.email)).limit(1);
  if (c.length === 0) redirect("/login");
  if (c[0].ndaAcceptedAt) redirect("/contractor/dashboard");

  async function accept() {
    "use server";
    await acceptNda();
    redirect("/contractor/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-8">
      <Card className="flex flex-col gap-5">
        <h1 className="t-h1">{t("contractor.nda.title")}</h1>
        <p>{t("contractor.nda.description1")}</p>
        <p>{t("contractor.nda.description2")}</p>
        <form action={accept} className="flex justify-end">
          <Button type="submit" icon={IconCheck}>{t("contractor.nda.acceptBtn")}</Button>
        </form>
      </Card>
    </main>
  );
}
