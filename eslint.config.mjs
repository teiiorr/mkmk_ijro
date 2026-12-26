import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// BIIB dizayn-tizimi gardi: o'rta nuqta (U+00B7) ajratuvchi sifatida taqiqlangan (qoida #3).
// O'rniga vergul, ikki nuqta yoki nuqta. Kerak bo'lsa qatorda eslint-disable.
const MIDDLE_DOT = "BIIB: o'rta nuqta «\u00b7» taqiqlangan: vergul, ikki nuqta yoki nuqta qo'ying (dizayn qoidasi #3).";

// UX-redizayn gardlari (DESIGN.md): har bir qoida avval "warn",
// buzilishlar 0 ga tushgach "error". Mahalliy "ux" plaginida, chunki flat-konfigda bir xil fayllar
// uchun ikkinchi no-restricted-syntax yozuvi birinchisini (U+00B7, error) almashtirib yuboradi.

// Interfeys fayllari: satrlarini server yozadigan fayllar (API, server import qiladigan logic-fayllar) va testlarsiz.
const UI_FILES = ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"];
const NOT_UI_FILES = [
  "src/app/api/**",
  "src/components/staff/task-edit/task-edit-logic.ts",
  "src/components/staff/staff-directory/logic.ts",
  "src/components/staff/staff-directory/card-schema.ts",
  "src/components/staff/normative-ack/logic.ts",
  "src/components/staff/task-control/control-logic.ts",
  "src/components/staff/announcements/logic.ts",
  "src/**/*.test.{ts,tsx}",
];

const isModuleSpecifier = (node) =>
  ["ImportDeclaration", "ExportAllDeclaration", "ExportNamedDeclaration", "ImportExpression"].includes(node.parent.type) ||
  (node.parent.type === "CallExpression" && node.parent.callee.type === "Identifier" && node.parent.callee.name === "require");

// Satr JSX atributining qiymati bo'lsa (shart yoki "+" orqali ham), atribut nomi; aks holda null.
function attributeName(node) {
  let child = node;
  for (let n = node.parent; n; child = n, n = n.parent) {
    switch (n.type) {
      case "JSXAttribute":
        return n.name.type === "JSXNamespacedName" ? n.name.name.name : n.name.name;
      case "ConditionalExpression":
        if (child === n.test) return null;
        break;
      case "BinaryExpression":
        if (n.operator !== "+") return null;
        break;
      case "LogicalExpression":
      case "TemplateLiteral":
      case "JSXExpressionContainer":
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        break;
      default:
        return null;
    }
  }
  return null;
}

// Tailwind sinfining utilitasi: variantlar (hover:, md:, data-[..]:) va "!" olib tashlanadi.
function utilityOf(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    if (token[i] === "[" || token[i] === "(") depth++;
    else if (token[i] === "]" || token[i] === ")") depth--;
    else if (token[i] === ":" && depth === 0) start = i + 1;
  }
  return token.slice(start).replace(/^!|!$/g, "");
}

// Sinf satrlari (className, cn(...), sinf xaritalari) tokenlari bo'yicha qoida: test true bersa, token belgilanadi.
function classRule(message, test) {
  return {
    meta: { type: "suggestion", schema: [], messages: { bad: message } },
    create(context) {
      const { sourceCode } = context;
      const check = (node, text) => {
        if (isModuleSpecifier(node)) return;
        const attr = attributeName(node);
        const classAttr = attr !== null && /class/i.test(attr);
        // variant="glass" kabi boshqa atributlar va yolg'iz "glass" (Button varianti nomi) sinf emas.
        if ((attr !== null && !classAttr) || (!classAttr && text.trim() === "glass")) return;
        const src = sourceCode.getText(node);
        let from = 0;
        for (const [token] of text.matchAll(/\S+/g)) {
          const at = src.indexOf(token, from);
          if (at >= 0) from = at + token.length;
          if (!test(utilityOf(token), token, node)) continue;
          const loc = at < 0 ? node.loc : {
            start: sourceCode.getLocFromIndex(node.range[0] + at),
            end: sourceCode.getLocFromIndex(node.range[0] + at + token.length),
          };
          context.report({ node, loc, messageId: "bad", data: { token } });
        }
      };
      return {
        Literal(node) {
          if (typeof node.value === "string") check(node, node.value);
        },
        TemplateElement(node) {
          check(node, node.value.cooked ?? node.value.raw);
        },
      };
    },
  };
}

const SIDE = "(?:-(?:[trblse]|[tb][lr]|[se][se]))?";
const LARGE_RADIUS = new RegExp(`^rounded${SIDE}-(?:xl|2xl|3xl)$`);
const ARBITRARY_RADIUS = new RegExp(`^rounded${SIDE}-\\[(\\d*\\.?\\d+)(px|rem)\\]$`);

const isLargeRadius = (utility) => {
  if (LARGE_RADIUS.test(utility)) return true;
  const m = ARBITRARY_RADIUS.exec(utility);
  return m !== null && Number(m[1]) * (m[2] === "rem" ? 16 : 1) > 12;
};

// Yagona ruxsat etilgan cheksiz animatsiya: Button loading ichidagi ButtonSpinner.
const inButtonSpinner = (node) => {
  for (let n = node.parent; n; n = n.parent) {
    if ((n.type === "FunctionDeclaration" || n.type === "VariableDeclarator") && n.id?.name === "ButtonSpinner") return true;
  }
  return false;
};

const noEmDash = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      bad: "UX: uzun tire «\u2014» taqiqlangan: vergul, ikki nuqta yoki nuqta qo'ying; bo'sh qiymatni ko'rsatmang yoki common.emptyValue ishlating.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    const check = (node, text) => {
      if (!text.includes("\u2014")) return;
      const at = sourceCode.getText(node).indexOf("\u2014");
      const loc = at < 0 ? node.loc : {
        start: sourceCode.getLocFromIndex(node.range[0] + at),
        end: sourceCode.getLocFromIndex(node.range[0] + at + 1),
      };
      context.report({ node, loc, messageId: "bad" });
    };
    return {
      JSXText(node) {
        check(node, node.value);
      },
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

const ux = {
  meta: { name: "ux" },
  rules: {
    "no-glass": classRule(
      "UX: «{{token}}»: shisha va fonni xiralashtirish (backdrop) taqiqlangan, qattiq sirt ishlating (bg-surface, border-line).",
      (utility, token) => token.includes("backdrop-") || /(^|[^a-z0-9])glass/i.test(token),
    ),
    "no-gradient": classRule(
      "UX: «{{token}}»: gradient taqiqlangan, bir xil rangli fon ishlating.",
      (utility, token) => /^bg-(gradient|linear|radial|conic)(-|$)/.test(utility) || token.includes("gradient("),
    ),
    "no-large-radius": classRule("UX: «{{token}}»: radius 12px dan katta bo'lmasin (6, 8 yoki 12).", isLargeRadius),
    "no-heavy-shadow": classRule(
      "UX: «{{token}}»: kuchli soya taqiqlangan, soya bitta va yengil (0 2px 8px).",
      (utility) => /^shadow-(xl|2xl)(\/|$)/.test(utility),
    ),
    "no-arbitrary-text-size": classRule(
      "UX: «{{token}}»: ixtiyoriy shrift o'lchami taqiqlangan, t-* shkala sinfini ishlating.",
      (utility) => /^text-\[[\d.]/.test(utility),
    ),
    "no-arbitrary-z": classRule(
      "UX: «{{token}}»: ixtiyoriy z-[..] taqiqlangan, shkala qatlamini ishlating (z-sticky, z-header, z-overlay, z-modal, z-toast).",
      (utility) => /^-?z-\[/.test(utility),
    ),
    "no-animate-in-out": classRule(
      "UX: «{{token}}»: animate-in/out taqiqlangan, o'tish faqat transition bilan (200-300 ms).",
      (utility) => /^animate-(in|out)$/.test(utility),
    ),
    "no-animate-spin": classRule(
      "UX: «{{token}}»: o'zi yasalgan spinner taqiqlangan, Button loading ishlating.",
      (utility, token, node) => utility === "animate-spin" && !inButtonSpinner(node),
    ),
    "no-em-dash": noEmDash,
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Ko'çirilgan pdf.js (scripts/vendor-pdfjs.mjs): uçinçi tomon minifikatsiya qilingan kodi.
    "public/pdfjs/**",
  ]),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "JSXText[value=/\\u00b7/]", message: MIDDLE_DOT },
        { selector: "Literal[value=/\\u00b7/]", message: MIDDLE_DOT },
        { selector: "TemplateElement[value.raw=/\\u00b7/]", message: MIDDLE_DOT },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui-biib/**"],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            { group: ["@/components/ui/*"], message: "UX: @/components/ui eskirgan kit, komponentni @/components/ui-biib dan oling." },
            { group: ["@radix-ui/*"], message: "UX: @radix-ui faqat @/components/ui-biib ichida ishlatiladi, kit komponentini oling." },
          ],
        },
      ],
    },
  },
  {
    files: UI_FILES,
    ignores: NOT_UI_FILES,
    plugins: { ux },
    rules: {
      "ux/no-glass": "warn",
      "ux/no-gradient": "warn",
      "ux/no-large-radius": "warn",
      "ux/no-heavy-shadow": "warn",
      "ux/no-arbitrary-text-size": "warn",
      "ux/no-arbitrary-z": "warn",
      "ux/no-animate-in-out": "warn",
      "ux/no-animate-spin": "warn",
      "ux/no-em-dash": "warn",
    },
  },
]);

export default eslintConfig;
