"use client";

import { useEffect, useRef, useState } from "react";

/** "Galle Face Hotel" -> "GF". */
export function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

/**
 * The bank-hosted merchant logo, or the merchant's initials when there is none or it fails to
 * load (bank image links break often), so every card keeps the same shape.
 */
export function MerchantLogo({ src, name }: { src: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // An image that failed before React hydrated never fires onError: check it once on mount.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (!src || broken) {
    return (
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-leaf-wash text-sm font-bold text-leaf">
        {initials(name)}
      </span>
    );
  }
  return (
    // Plain img: we link to the bank's image and never proxy or store it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      width={44}
      height={44}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      className="h-11 w-11 shrink-0 rounded-lg border border-mist bg-white object-contain"
    />
  );
}
