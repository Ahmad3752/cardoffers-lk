/**
 * Helpers for Next.js (App Router) pages that embed their data in the React Server Components
 * payload: `<script>self.__next_f.push([1,"..."])</script>`. Used by DFCC.
 */

/** All payload chunks of the page joined into one string. */
export function rscText(html: string): string {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let text = "";
  for (const m of html.matchAll(re)) text += JSON.parse(m[1]!) as string;
  return text;
}

/** Index of the `{` that opens the object containing position `at` (braces inside strings are rare here). */
function objectStart(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i >= 0; i--) {
    const c = text[i];
    if (c === "}") depth++;
    else if (c === "{") {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
}

function objectEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i;
  }
  return -1;
}

/**
 * Every JSON object in the payload that contains the literal `marker` (e.g. `"type":"card_offers_item"`),
 * parsed. The payload repeats blocks, so callers should dedupe by id.
 */
export function findObjects(text: string, marker: string): unknown[] {
  const out: unknown[] = [];
  let at = -1;
  while ((at = text.indexOf(marker, at + 1)) !== -1) {
    const start = objectStart(text, at);
    const end = start < 0 ? -1 : objectEnd(text, start);
    if (end < 0) continue;
    try {
      out.push(JSON.parse(text.slice(start, end + 1)));
    } catch {
      // not a plain JSON object: skip
    }
  }
  return out;
}
