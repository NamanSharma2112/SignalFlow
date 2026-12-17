import Link from "next/link";
import { Cross } from "@/components/landing/frame";
import { Logo } from "@/components/logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/product", label: "Modules" },
      { href: "/learn", label: "How funnels leak" },
      { href: "/integrations", label: "Integrations" },
      { href: "/docs", label: "Docs" },
      { href: "/case-study/ecommerce-measurement", label: "Case study" },
    ],
  },
  {
    title: "Dashboard",
    links: [
      { href: "/overview", label: "Live demo" },
      { href: "/analytics", label: "Google Analytics" },
      { href: "/lab", label: "Measurement lab" },
      { href: "/tracker", label: "Tracker setup" },
      { href: "/start", label: "Get started" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative border-t border-dashed border-foreground/15 px-1 py-12 text-sm">
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Logo className="size-5" />
            <span className="font-heading text-xl">SignalFlow</span>
          </div>
          <p className="mt-3 max-w-xs text-muted-foreground">Understand your audience. Find growth. Run better experiments.</p>
          <p className="mt-4 font-mono text-[11px] text-muted-foreground">Press ⌘K anywhere to jump around.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{c.title}</p>
            <ul className="mt-3 space-y-2">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted-foreground transition-colors duration-150 hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <Cross className="-top-[5.5px] -left-[5.5px] max-md:hidden" />
      <Cross className="-top-[5.5px] -right-[5.5px] max-md:hidden" />
    </footer>
  );
}
