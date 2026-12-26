import type { MetadataRoute } from "next";
import { APP_NAME, ORG_NAME } from "@/lib/brand";

/** Telefon ekraniga qöşilganda ilovaning nomi, belgisi va foni. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME}, ${ORG_NAME}`,
    short_name: APP_NAME,
    start_url: "/",
    display: "standalone",
    background_color: "#090705",
    theme_color: "#090705",
    icons: [
      { src: "/brand/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
