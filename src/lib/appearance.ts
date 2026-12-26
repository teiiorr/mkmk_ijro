/** Körinişni birinçi çizişdan oldin qöyadigan sozlamalar. Tanlov şu qurilmada saqlanadi. */
export const TONES = ["gold", "graphite", "blue", "green", "violet", "garnet"] as const;
export type Tone = (typeof TONES)[number];

export const isTone = (v: unknown): v is Tone => (TONES as readonly unknown[]).includes(v);

/**
 * <head> içidagi skript: mavzu va fon rangi sahifa çizilişidan oldin qöyiladi, begona rang miltillamaydi.
 * `opened`: yuklaniş ekrani shu oynada bir marta körsatilgan, qaytadan kerak emas.
 */
export const APPEARANCE_SCRIPT = `(function(){var r=document.documentElement;try{var s=localStorage.getItem("theme"),t=s==="light"||s==="dark"?s:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light",c=localStorage.getItem("tone");r.dataset.theme=t;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;if(c&&c!=="gold"&&${JSON.stringify(TONES)}.indexOf(c)>0)r.dataset.tone=c;if(sessionStorage.getItem("opened"))r.dataset.opened="";else sessionStorage.setItem("opened","1")}catch(e){r.dataset.theme=r.dataset.theme||"dark"}})();`;
