// Single source of truth for the independent Manar Al Atabeh Carpets business.
// Only the two customer-facing Nablus stores are listed here.
export const BRAND_AR = 'منار العتبة للسجاد والموكيت';
export const BRAND_EN = 'Manar Al Atabeh Carpets';
export const FACEBOOK_URL = 'https://www.facebook.com/manaralatabeh/';
export const INSTAGRAM_URL = 'https://www.instagram.com/manar_atabeh_company/';

export const STORE_BRANCHES = [
  {
    id: 'yafa',
    pagePath: '/locations/yafa',
    mapsUrl: 'https://maps.google.com/maps?cid=424747306956190801',
    name: 'فرع شارع يافا',
    streetAddress: 'شارع يافا، عين الصبيان، بجانب قاعة القلعة',
    address: 'شارع يافا، عين الصبيان، بجانب قاعة القلعة، نابلس',
    telephone: '+970599085646',
    phoneDisplay: '0599 085 646'
  },
  {
    id: 'granada',
    pagePath: '/locations/granada',
    name: 'فرع شارع غرناطة',
    streetAddress: 'شارع غرناطة، وسط البلد، عمارة الدبس',
    address: 'شارع غرناطة، وسط البلد، عمارة الدبس، نابلس',
    telephone: '+970594393930',
    phoneDisplay: '0594 393 930'
  }
];

export const CONTACT_LINKS = [
  { label: 'فيسبوك', url: FACEBOOK_URL },
  { label: 'إنستغرام', url: INSTAGRAM_URL }
];
