// Temporary page body until the page is built (SPEC §10 order).
export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <section className="rise" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h1 style={{ fontSize: 48, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{title}</h1>
      <p style={{ fontSize: 18, color: "var(--text-2)" }}>{note}</p>
    </section>
  );
}
