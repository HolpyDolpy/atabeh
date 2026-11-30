'use client';

import Link from 'next/link';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';

const copyVariants={
  hidden:{opacity:0,y:22},
  visible:{opacity:1,y:0,transition:{duration:.6,ease:[.22,.61,.36,1],staggerChildren:.08}},
};
const itemVariants={
  hidden:{opacity:0,y:12},
  visible:{opacity:1,y:0,transition:{duration:.42,ease:'easeOut'}},
};

// Shared by the homepage and its initial streaming fallback so the first
// contentful frame matches the final hero instead of a product-grid skeleton.
export default function HomeHeroContent() {
  const reduced=useReducedMotion();
  const initial=reduced?false:'hidden';
  const animate=reduced?false:'visible';

  return <LazyMotion features={domAnimation}>
    <m.div className="container hero-content-v27" initial={initial} animate={animate} variants={copyVariants}>
      <m.div className="hero-copy-v27" variants={itemVariants}>
        <m.h1 variants={itemVariants}>السجادة التي <em>تكمل بيتك.</em></m.h1>
        <m.p variants={itemVariants}>سجاد وموكيت مختار بعناية، بمقاسات وأسعار واضحة.</m.p>
        <m.div className="hero-actions-v24" variants={itemVariants}>
          <Link prefetch={false} className="btn btn-primary" href="/shop">تصفّح السجاد</Link>
          <Link className="hero-category-link" href="#home-category-strip">اختر حسب النوع</Link>
        </m.div>
      </m.div>
    </m.div>
    <a className="hero-scroll-cue" href="#home-category-strip" aria-label="انتقل إلى التصنيفات"><span aria-hidden="true"/></a>
  </LazyMotion>;
}
