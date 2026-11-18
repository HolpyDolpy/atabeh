import { prisma } from './db';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { publicMediaUrl } from './publicMedia';

export const HOME_DEFAULTS = {
  heroVideo: '/videos/hero-carpet-topdown.mp4',
  heroPoster: '/videos/hero-carpet-topdown.jpg',
  roomPhoto: '/images/hero.webp',
  featuredProductIds: '',
  showcaseTitle: 'من أعمالنا',
  showcaseCards: '[]',
  socialInstagram: '',
  socialTikTok: '',
  socialFacebook: ''
};

async function loadSettings(){
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.keys(HOME_DEFAULTS) } } });
  const values = {...HOME_DEFAULTS};
  for (const row of rows) values[row.key] = row.value;
  // Upgrade only the old bundled defaults; explicit admin-selected media stays intact.
  if(values.heroVideo==='/videos/hero-loop.mp4') values.heroVideo=HOME_DEFAULTS.heroVideo;
  if(values.heroPoster==='/videos/hero-a.webp'||values.heroPoster==='/videos/hero-a.jpg') values.heroPoster=HOME_DEFAULTS.heroPoster;
  return values;
}

const publicSettingsQuery=unstable_cache(async()=>{
  const values=await loadSettings();
  values.heroPoster=publicMediaUrl(values.heroPoster,'site','heroPoster');
  values.roomPhoto=values.roomPhoto?publicMediaUrl(values.roomPhoto,'site','roomPhoto'):'';
  values.heroVideo=publicMediaUrl(values.heroVideo,'site','heroVideo');
  try{
    const cards=JSON.parse(values.showcaseCards||'[]');
    if(Array.isArray(cards)) values.showcaseCards=JSON.stringify(cards.map((card,index)=>({...card,image:publicMediaUrl(card?.image,'showcase',index)})));
  }catch{values.showcaseCards='[]'}
  return values;
},['homepage-settings-v3'],{revalidate:600,tags:['site-settings']});

export const getHomeSettings=cache(loadSettings);
export const getPublicHomeSettings=cache(async()=>{
  try{return await publicSettingsQuery()}
  catch(error){
    console.error('Public homepage settings unavailable:',error?.code||error?.message||error);
    return {...HOME_DEFAULTS};
  }
});


export function parseFeaturedProductIds(value){
  try{
    const parsed=JSON.parse(String(value||'[]'));
    if(!Array.isArray(parsed))return [];
    return [...new Set(parsed.filter(id=>typeof id==='string'&&id.length>0&&id.length<=100))].slice(0,5);
  }catch{return []}
}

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
