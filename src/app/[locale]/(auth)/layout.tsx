import { getTranslations } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/brand-logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("app");
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex w-full justify-end px-4 pt-[max(1rem,var(--safe-top))] sm:px-6">
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:px-8">
        <div className="flex w-full max-w-md flex-col items-center gap-7">
          <div className="flex flex-col items-center gap-3">
            <BrandLogo variant="column" />
            <p className="text-[var(--ink-3)]">{t("organizationKind")}</p>
          </div>
          <div className="w-full">{children}</div>
        </div>
      </main>
    </div>
  );
}
