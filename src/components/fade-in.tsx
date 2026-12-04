"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";

export default function FadeIn({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.14, once: false, margin: "0px 0px -35px 0px" });
  const reduceMotion = useReducedMotion();

  return <motion.div ref={ref} className={className} initial={false} animate={reduceMotion || inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }} transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1], delay: inView && !reduceMotion ? delay : 0 }}>{children}</motion.div>;
}
