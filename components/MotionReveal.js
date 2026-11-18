'use client';

import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';

export default function MotionReveal({ children, className = '', delay = 0 }) {
  const reduced = useReducedMotion();
  return <LazyMotion features={domAnimation} strict>
    <m.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 14 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={reduced ? undefined : { duration: 0.34, delay, ease: 'easeOut' }}
    >{children}</m.div>
  </LazyMotion>;
}
