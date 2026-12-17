import type { MetadataRoute } from "next";

/** Lets a founder add Vigie to their phone's home screen and open it full screen, like an app. Data stays in the browser as before. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vigie: weekly market scan",
    short_name: "Vigie",
    description: "What your rivals changed, which events are worth your hours, which companies fit. Every quote checked, every call yours.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#05070a",
    theme_color: "#05070a",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "This week's brief", url: "/" },
      { name: "Rivals", url: "/rivals" },
      { name: "Decision log", url: "/log" },
    ],
  };
}
