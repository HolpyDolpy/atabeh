'use client';

import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

export default function AnimatedNumber({ value }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState(reduced ? target : 0);

  useEffect(() => {
    if (reduced || target <= 0) {
      setCurrent(target);
      return;
    }
    let frame = 0;
    const started = performance.now();
    const step = now => {
      const progress = Math.min(1, (now - started) / 420);
      setCurrent(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reduced, target]);

  return <LazyMotion features={domAnimation} strict><m.span initial={false} animate={{ opacity: 1 }} transition={{ duration: .2 }}>{current}</m.span></LazyMotion>;
}
