export default function ToolIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="guide wrap">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
