export {};

declare global {
  interface Window {
    signalflow?: {
      track: (name: string, props?: Record<string, string | number | boolean>) => void;
      optOut: () => void;
      optIn: () => void;
      q?: unknown[];
    };
  }
}
