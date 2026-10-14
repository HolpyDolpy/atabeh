import { prisma } from './db';

export const HOME_DEFAULTS = {
  heroVideo: '/videos/hero-loop.mp4',
  heroPoster: '/videos/hero-a.jpg',
  promoImage1: '/images/rug-1.png',
  promoTitle1: 'تفاصيل تختارها أنت',
  promoText1: 'اللون والنقشة والمقاس الذي يناسب بيتك، في مكان واحد.',
  promoLink1: '/shop',
  promoImage2: '/images/rug-2.png',
  promoTitle2: 'اختيار أسهل للبيت',
  promoText2: 'من أول نظرة إلى آخر تفصيلة، اكتشف السجادة التي تكمل مكانك.',
  promoLink2: '/shop',
  showcaseCards: '[]',
  socialInstagram: '',
  socialTikTok: '',
  socialFacebook: ''
};

export async function getHomeSettings(){
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.keys(HOME_DEFAULTS) } } });
  const values = {...HOME_DEFAULTS};
  for (const row of rows) values[row.key] = row.value;
  return values;
}
