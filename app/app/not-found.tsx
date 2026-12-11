import Link from "next/link";

export default function NotFound() {
  return (
    <main className="pt-10">
      <h1 className="text-2xl font-bold">This offer has ended or doesn&apos;t exist</h1>
      <p className="mt-2 text-ink-soft">Offers disappear from here the day after they expire.</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-ink px-5 py-3 font-bold text-paper no-underline">
        See live offers
      </Link>
    </main>
  );
}
