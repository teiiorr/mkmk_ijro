export type MoneyUnit = "billion" | "million" | "plain";

/** Ikki xonagaça yaxlitlangan ixçam summa: 10 800 000 000 → "10,8" + billion. */
export function shortMoney(amount: number): { n: string; unit: MoneyUnit } {
  const abs = Math.abs(amount);
  const short = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");
  if (abs >= 1e9) return { n: short(amount / 1e9), unit: "billion" };
  if (abs >= 1e6) return { n: short(amount / 1e6), unit: "million" };
  return { n: Math.round(amount).toLocaleString("ru-RU"), unit: "plain" };
}

type MoneyKey = `common.money.${MoneyUnit}`;

/** Oddiy odam bir qarashda öqiydigan summa: "10,8 mlrd soʻm". Boşqa valyutada töliq son va kodi. */
export function moneyText(t: (key: MoneyKey, values: { n: string }) => string, amount: number, currency = "UZS"): string {
  if (currency !== "UZS") return `${Math.round(amount).toLocaleString("ru-RU")} ${currency}`;
  const { n, unit } = shortMoney(amount);
  return t(`common.money.${unit}`, { n });
}
