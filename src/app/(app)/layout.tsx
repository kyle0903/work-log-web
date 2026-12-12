import { Nav } from "@/components/Nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Nav />
      <main style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "40px 24px 96px" }}>
        {children}
      </main>
    </>
  );
}
