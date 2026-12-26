export default function ToolIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mx-auto w-full max-w-5xl px-5 py-8 text-sm leading-7 text-[#344432]">
    <h2 className="mb-2 text-xl font-semibold">{title}</h2>
    <p className="max-w-2xl">{children}</p>
  </section>;
}
