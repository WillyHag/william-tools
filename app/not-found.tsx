import Link from "next/link";

export const metadata = { title: "Siden finnes ikke | William Hagen", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="wrap py-16">
      <h1 className="subhead">Siden finnes ikke</h1>
      <p className="mt-4">Jeg finner ikke siden du leter etter.</p>
      <Link className="action mt-6" href="/">Til alle verktøy ↗</Link>
    </div>
  );
}
