import type { Metadata } from "next";
import { ProductPage } from "@/components/site/pages/product-page";

export const metadata: Metadata = { title: "Product", description: "Six growth modules on one engine: overview, funnels, social, campaigns, experiments and recommendations." };

export default function Page() {
  return <ProductPage />;
}
