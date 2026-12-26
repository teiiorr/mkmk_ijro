/** Yorliqlar siğmay suriladigan bölsa, tanlangani örtaga keladi. Sahifa qimirlamaydi, faqat qator suriladi. */
export function centerActive(box: HTMLElement | null, selector: string) {
  const on = box?.querySelector<HTMLElement>(selector);
  if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
}
