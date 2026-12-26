/**
 * Siğmagan qatorni aylantiradi (components/ui-biib/Line.tsx). Butun ekranga bitta kuzatuvçi yetadi:
 * faqat körinib turgan va siğmagan qator harakatlanadi. Harakat transform bilan, videokartada yuradi,
 * şuning uçun skroll va bosiş sekinlaşmaydi.
 */
const GAP = 48;
/** Har aylanişdan oldin boşi öqilsin deb tinç turadi, ms. */
const HOLD = 1600;
/** Tezlik harf ölçamiga nisbatan: katta va kiçik matn bir xil öqiladi. */
const EM_PER_SECOND = 1.8;

type Run = { animation: Animation; width: number };
const runs = new WeakMap<HTMLElement, Run>();
const onScreen = new WeakSet<HTMLElement>();
let sizes: ResizeObserver | null = null;
let views: IntersectionObserver | null = null;

const textOf = (line: HTMLElement) => line.firstElementChild as HTMLElement | null;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function stop(line: HTMLElement) {
  runs.get(line)?.animation.cancel();
  runs.delete(line);
}

function start(line: HTMLElement, width: number) {
  const text = textOf(line);
  if (!text || typeof text.animate !== "function" || runs.get(line)?.width === width) return;
  stop(line);
  const shift = width + GAP;
  const total = HOLD + (shift / (parseFloat(getComputedStyle(text).fontSize) * EM_PER_SECOND)) * 1000;
  const animation = text.animate(
    [{ transform: "translateX(0)" }, { transform: "translateX(0)", offset: HOLD / total }, { transform: `translateX(${-shift}px)` }],
    { duration: total, iterations: Infinity },
  );
  runs.set(line, { animation, width });
}

const widthOf = (el: HTMLElement | null) => el?.getBoundingClientRect().width ?? 0;

/** Avval hammasi ölçanadi, keyin özgaradi: brauzer joylaşuvni bir marta hisoblaydi. */
export function fitLines(lines: HTMLElement[]) {
  if (still()) return;
  const measured = lines.map((line) => ({ line, width: widthOf(textOf(line)), room: widthOf(line) }));
  for (const { line, width, room } of measured) {
    if (room === 0) continue;
    // Bir pikselga yetmagan farq köz ilğamaydi: na harakat, na uç nuqta kerak.
    const overflows = width > room + 1;
    line.dataset.run = overflows ? "on" : "off";
    if (overflows && onScreen.has(line)) start(line, Math.ceil(width));
    else stop(line);
  }
}

export function watchLine(line: HTMLElement) {
  sizes ??= new ResizeObserver((entries) => fitLines(entries.map((e) => e.target as HTMLElement)));
  views ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) onScreen.add(e.target as HTMLElement);
      else onScreen.delete(e.target as HTMLElement);
    }
    fitLines(entries.map((e) => e.target as HTMLElement));
  });
  sizes.observe(line);
  views.observe(line);
  return () => {
    sizes?.unobserve(line);
    views?.unobserve(line);
    onScreen.delete(line);
    stop(line);
  };
}
