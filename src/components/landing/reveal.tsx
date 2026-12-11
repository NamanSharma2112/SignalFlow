"use client";

import { motion } from "motion/react";

/** Fades a block up once as it scrolls in. Transform and opacity only. */
export function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ type: "spring", duration: 0.6, bounce: 0, delay }}
    >
      {children}
    </motion.div>
  );
}
