import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gym Buddy",
    short_name: "Gym Buddy",
    description: "Tracking your progress bareng gym buddy",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1a30",
    theme_color: "#0b1a30",
    lang: "id",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
