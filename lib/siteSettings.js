import { prisma } from './db';
import { cache } from 'react';

export const HOME_DEFAULTS = {
  heroVideo: '/videos/hero-loop.mp4',
  heroPoster: '/videos/hero-a.jpg',
  showcaseTitle: 'من أعمالنا',
  showcaseCards: '[]',
  socialInstagram: '',
  socialTikTok: '',
  socialFacebook: ''
};

export const getHomeSettings=cache(async function getHomeSettings(){
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.keys(HOME_DEFAULTS) } } });
  const values = {...HOME_DEFAULTS};
  for (const row of rows) values[row.key] = row.value;
  return values;
});

export function parseShowcaseCards(value){
  try{
    const cards=JSON.parse(String(value||'[]'));
    if(!Array.isArray(cards)) return [];
    return cards.slice(0,24).map(card=>{
      const link=String(card?.link||'').trim();
      return {
        image:String(card?.image||'').trim(),
        title:String(card?.title||'').trim(),
        description:String(card?.description||'').trim(),
        link:link.startsWith('/')||link.startsWith('https://')?link:'',
        size:card?.size==='large'?'large':'small'
      };
    }).filter(card=>card.image&&card.title);
  }catch{return []}
}
