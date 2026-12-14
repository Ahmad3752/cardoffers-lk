"use client";

import { useRouter } from "next/navigation";
import type { FormEvent, ReactNode } from "react";

/**
 * The home page's search and dropdowns. A dropdown applies as soon as it changes; picking a bank
 * clears the card (the Card dropdown then lists only that bank's cards). Empty values are left out
 * of the URL. Without JavaScript it is a plain GET form with an Apply button.
 */
export function FilterForm({ children }: { children: ReactNode }) {
  const router = useRouter();

  function go(form: HTMLFormElement) {
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      const v = String(value).trim();
      if (v && !(key === "sort" && v === "best")) params.set(key, v);
    }
    const s = params.toString();
    router.push(s ? `/?${s}` : "/", { scroll: false });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    go(e.currentTarget);
  }

  function onChange(e: FormEvent<HTMLFormElement>) {
    const target = e.target;
    if (!(target instanceof HTMLSelectElement)) return; // typing in the search box waits for Enter
    const form = e.currentTarget;
    if (target.name === "bank") {
      const card = form.elements.namedItem("card");
      if (card instanceof HTMLSelectElement) card.value = "";
    }
    go(form);
  }

  return (
    <form action="/" method="get" role="search" aria-label="Find offers" onSubmit={onSubmit} onChange={onChange}>
      {children}
    </form>
  );
}
