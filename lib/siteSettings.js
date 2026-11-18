import { prisma } from './db';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { publicMediaUrl } from './publicMedia';
import { CLEAN_ROOM_FALLBACK, isBlockedPromotionalMedia } from './disallowedMedia';
import { isLegacyMedia } from './legacyMediaKeys';

function shouldReplaceHomepageMedia(value) {
  return isBlockedPromotionalMedia(value) || isLegacyMedia(value);
}

const STAGING_HERO_VIDEO = '/videos/hero-carpet-topdown.mp4';
const STAGING_HERO_POSTER = '/videos/hero-carpet-topdown.jpg';

export const HOME_DEFAULTS = {
  heroVideo: '',
  heroPoster: STAGING_HERO_POSTER,
  roomPhoto: CLEAN_ROOM_FALLBACK,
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
  // Keep the latest storefront intact while replacing only its previous bundled hero media.
  if(values.heroVideo==='/media/hero-latest.mp4'||values.heroVideo==='/videos/hero-loop.mp4') values.heroVideo=STAGING_HERO_VIDEO;
  if(values.heroVideo===STAGING_HERO_VIDEO) values.heroPoster=STAGING_HERO_POSTER;
  if(values.heroPoster===CLEAN_ROOM_FALLBACK||values.heroPoster==='/videos/hero-a.webp'||values.heroPoster==='/videos/hero-a.jpg') values.heroPoster=STAGING_HERO_POSTER;
  if (shouldReplaceHomepageMedia(values.heroVideo)) values.heroVideo = '';
  if (!values.heroVideo || values.heroVideo === STAGING_HERO_VIDEO) values.heroPoster = STAGING_HERO_POSTER;
  if (shouldReplaceHomepageMedia(values.heroPoster)) values.heroPoster = CLEAN_ROOM_FALLBACK;
  if (shouldReplaceHomepageMedia(values.roomPhoto)) values.roomPhoto = CLEAN_ROOM_FALLBACK;
  return values;
}

const publicSettingsQuery=unstable_cache(async()=>{
  const values=await loadSettings();
  values.heroPoster=shouldReplaceHomepageMedia(values.heroPoster)?CLEAN_ROOM_FALLBACK:publicMediaUrl(values.heroPoster,'site','heroPoster');
  values.roomPhoto=values.roomPhoto&&!shouldReplaceHomepageMedia(values.roomPhoto)?publicMediaUrl(values.roomPhoto,'site','roomPhoto'):CLEAN_ROOM_FALLBACK;
  values.heroVideo=values.heroVideo&&!shouldReplaceHomepageMedia(values.heroVideo)?publicMediaUrl(values.heroVideo,'site','heroVideo'):'';
  try{
    const cards=JSON.parse(values.showcaseCards||'[]');
    if(Array.isArray(cards)) values.showcaseCards=JSON.stringify(cards.filter(card=>!shouldReplaceHomepageMedia(card?.image)).map((card,index)=>({...card,image:publicMediaUrl(card?.image,'showcase',index)})));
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
