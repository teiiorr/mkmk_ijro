"use client";
import { useEffect } from "react";
import { BrandLogo } from "@/components/brand-logo";

/**
 * Yuklaniş ekrani: faqat birinçi oçilişda, sahifalar orasida emas (brand.css, .splash). Ilova tayyor
 * bölişi bilan ketadi, JavaScript umuman kelmasa ham 4 soniyada özi yopiladi.
 */
export function Splash() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ready = "";
    const id = setTimeout(() => { root.dataset.opened = ""; }, 300);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="splash">
      <BrandLogo variant="column" />
    </div>
  );
}
