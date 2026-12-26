// Ekspertlar kengashi arxivi uçun umumiy qiymatlar: server amallari ham, mijoz komponenti ham işlatadi.

/** Hujjat turlari, sahifada şu tartibda körsatiladi. Yangi tur qöşilsa, xabarlar fayllariga ham qöşing. */
export const EXPERT_DOC_CATEGORIES = ["buyruq", "bayon", "xulosa", "boshqa"] as const;
export type ExpertDocCategory = (typeof EXPERT_DOC_CATEGORIES)[number];

/** Kengash sahifasini yuritadiganlar (majlis, kun tartibi, arxiv): studiyalar va kuzatuvçilar emas. */
export const COUNCIL_MANAGERS = ["direktor", "orinbosar", "koordinator", "bolim_boshligi", "bosh_mutaxassis", "yetakchi_mutaxassis", "mutaxassis", "hr"] as const;
