import { redirect } from "next/navigation";

/** Eski "Ichki hujjatlar" havolalari (bildirgilar, buyruqlar, alifbo) endi bitta sahifaga. */
export default function LegacyInternalDocs() {
  redirect("/yangi-alifbo");
}
