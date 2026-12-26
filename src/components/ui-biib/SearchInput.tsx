import { IconSearch } from "@tabler/icons-react";
import { Input, type InputProps } from "./Input";

/** Qidiruv maydoni: çapda lupa, telefonda "Qidiruv" tugmali klaviatura. */
export function SearchInput(props: InputProps) {
  return (
    <span className="relative block">
      <IconSearch aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-3" stroke={1.75} />
      <Input type="search" inputMode="search" enterKeyHint="search" autoComplete="off" className="pl-12" {...props} />
    </span>
  );
}
