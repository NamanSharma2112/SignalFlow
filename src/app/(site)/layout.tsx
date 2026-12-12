import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

/** The public site: navbar, a page frame with dashed rails, and the footer. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="paper-grain min-h-svh overflow-x-clip">
      <SiteNav />
      <div className="relative mx-auto max-w-6xl px-5 md:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-5 border-l border-dashed border-foreground/15 md:left-8" />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-5 border-r border-dashed border-foreground/15 md:right-8" />
        <main>{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
