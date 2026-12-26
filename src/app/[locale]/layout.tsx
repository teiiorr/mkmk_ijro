import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { toBcp47 } from "@/i18n/bcp47";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";
import { InlineScript } from "@/components/inline-script";
import { Splash } from "@/components/splash";
import { AppToaster } from "@/components/app-toaster";
import { TapSound } from "@/components/tap-sound";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { AppLinkBridge } from "@/components/viewer/app-link-bridge";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <html
      lang={toBcp47(locale)}
      data-locale={locale}
      suppressHydrationWarning
    >
      <head>
        {/* Mavzu va fon rangi birinçi böyoqdan oldin qöyiladi: begona rang miltillamaydi. */}
        <InlineScript code={APPEARANCE_SCRIPT} />
        <link rel="preload" as="font" type="font/woff2" href="/fonts/jost-uz-latin.woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <NextIntlClientProvider>
          <Splash />
          <ConfirmProvider>{children}</ConfirmProvider>
          <AppLinkBridge />
        </NextIntlClientProvider>
        <TapSound />
        <AppToaster />
      </body>
    </html>
  );
}
