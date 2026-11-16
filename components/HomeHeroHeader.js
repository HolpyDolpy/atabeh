'use client';

import { useEffect } from 'react';

// The homepage navigation is glass over the video at the top, then becomes
// fully legible on cream once the customer scrolls into the catalog.
export default function HomeHeroHeader(){
  useEffect(()=>{
    document.body.classList.add('atabeh-home-context');
    const update=()=>document.body.classList.toggle('atabeh-home-scrolled',window.scrollY>90);
    update();
    window.addEventListener('scroll',update,{passive:true});
    return ()=>{
      window.removeEventListener('scroll',update);
      document.body.classList.remove('atabeh-home-scrolled');
      document.body.classList.remove('atabeh-home-context');
    };
  },[]);
  return null;
}
