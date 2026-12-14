import type { MetadataRoute } from "next";

/** Lets phones add the site to the home screen with its own name and icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Card offers Sri Lanka",
    short_name: "Card offers",
    description: "Which of my cards gets a discount here? Every Sri Lankan bank card offer in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f3f4",
    theme_color: "#1a5fb4",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
