import Link from "next/link";

export default function NotFound() {
  return (
    <main className="pt-12 text-center">
      <h1 className="text-2xl font-bold">This offer has ended or doesn&apos;t exist</h1>
      <p className="mt-2 text-ink-soft">Offers disappear from here the day after they expire.</p>
      <Link href="/" className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 font-bold text-white no-underline transition-colors duration-150 hover:bg-accent-hover">
        See live offers
      </Link>
    </main>
  );
}
