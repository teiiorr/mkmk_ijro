import type { NavItem, NavRule, NavViewer } from "./types";

export function isAllowed(rule: NavRule, v: NavViewer): boolean {
  switch (rule.kind) {
    case "all":
      return true;
    case "positions":
      return rule.positions.includes(v.position);
    case "flag":
      return v.flags[rule.flag];
    case "owner":
      return v.isOwner;
  }
}

/** Köruvçiga oçiq bandlar. */
export const allowedItems = (items: NavItem[], v: NavViewer) => items.filter((i) => isAllowed(i.rule, v));

const hit = (path: string, p: string) => path === p || path.startsWith(`${p}/`);

/** Qaysi band yoniq: manzilning özi yoki uning içidagi sahifa (`views` ham). */
export const activeKey = (pathname: string, items: NavItem[]) => items.find((i) => [i.href, ...(i.views ?? [])].some((p) => hit(pathname, p)))?.key ?? null;
