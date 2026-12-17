export {};

declare global {
  interface Window {
    signalflow?: {
      track: (name: string, props?: Record<string, string | number | boolean>, ecommerce?: import("@/lib/ga4-ecommerce").Ecommerce) => void;
      optOut: () => void;
      optIn: () => void;
      q?: unknown[];
    };
  }
}
