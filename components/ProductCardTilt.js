'use client';

import { LazyMotion, domAnimation, m, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';

export default function ProductCardTilt({ children }) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [8, -8]), { stiffness: 220, damping: 24 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-8, 8]), { stiffness: 220, damping: 24 });
  const glareX = useTransform(x, [-0.5, 0.5], ['18%', '82%']);
  const glareY = useTransform(y, [-0.5, 0.5], ['18%', '82%']);
  function move(event) {
    if (reduced) return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - rect.left) / rect.width - 0.5);
    y.set((event.clientY - rect.top) / rect.height - 0.5);
  }
  function reset() { x.set(0); y.set(0); }
  return <LazyMotion features={domAnimation} strict><m.div className="product-card-tilt" onPointerMove={move} onPointerLeave={reset} style={reduced ? undefined : { rotateX, rotateY, transformPerspective: 900, '--card-glare-x': glareX, '--card-glare-y': glareY }}>{children}</m.div></LazyMotion>;
}
