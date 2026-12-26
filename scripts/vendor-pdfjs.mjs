// pdf.js'ni public/pdfjs/<versiya>/ ga ko'çiradi: PDF ko'rgiç (/korish) uni bundler'siz,
// statik fayl sifatida yuklaydi. Android ilovasidagi WebView PDF'ni özi ko'rsata olmaydi.
// pdfjs-dist versiyasi yangilangandan keyin işga tuşiring va natijani kommit qiling:
//   node scripts/vendor-pdfjs.mjs
// So'ng src/lib/app-shell/pdfjs.ts dagi PDFJS_VERSION'ni yangilang (test tekşiradi).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = dirname(require.resolve("pdfjs-dist/package.json"));
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const out = join(process.cwd(), "public", "pdfjs", version);

if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });
// Legacy build: eski WebView'larda ham işlaydi (zamonaviy JS imkoniyatlari polifil bilan).
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) cpSync(join(root, "legacy", "build", f), join(out, f));
cpSync(join(root, "standard_fonts"), join(out, "standard_fonts"), { recursive: true });
cpSync(join(root, "cmaps"), join(out, "cmaps"), { recursive: true });
cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
console.log(`pdf.js ${version} -> ${out}`);
