import type { Product } from '@/types/database';
import { matchPath } from 'react-router';
import { productDescription, productLongDescription, productTitle } from '@/lib/i18n';

type Metadata = { title: string; description: string; canonical: string; image: string; locale: string };
type LocalizedText = Record<'ar' | 'en', [string, string]>;
const defaultImage = 'https://digzoom.com/images/digzoom-logo-side-new.jpg';

function metadataImage(image?: string): string {
  if (!image) return defaultImage;
  try {
    const url = new URL(image, 'https://digzoom.com');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : defaultImage;
  } catch {
    return defaultImage;
  }
}

const catalogDescription = {
  ar: 'استكشف القوالب الرقمية وأدوات العمل وخدمات التسويق وإدارة المتاجر وأتمتة خدمة العملاء من ديجي زوم.',
  en: 'Explore digital templates, business tools, marketing, store management and customer service automation from DigZoom.',
};

const descriptions: Record<string, LocalizedText> = {
  '/projects': { ar: ['مشاريع ديجي زوم', 'منصة زر للتقنية وأدوات التسويق من ديجي زوم.'], en: ['DigZoom Projects','Explore ZIRR Tech and business tools from DigZoom.'] },
  '/': {
    ar: ['ديجي زوم | إدارة المواقع والتسويق وأتمتة المحادثات', catalogDescription.ar],
    en: ['DigZoom | Websites, Marketing and Customer Automation', catalogDescription.en],
  },
  '/store': {
    ar: ['متجر ديج زوم | منتجات رقمية وخدمات أعمال', catalogDescription.ar],
    en: ['DigZoom Store | Digital Products and Business Services', catalogDescription.en],
  },
  '/shop': {
    ar: ['تصفّح المنتجات | ديج زوم', catalogDescription.ar],
    en: ['Browse Products | DigZoom', catalogDescription.en],
  },
  '/marketing': {
    ar: ['إدارة المواقع والتسويق | ديج زوم', 'نحدّث موقعك ومنتجاتك وعروضك، ونصمّم محتوى حساباتك بخطة واضحة.'],
    en: ['Website Management and Marketing | DigZoom', 'Keep your website, products and offers up to date, with a clear plan for your social content.'],
  },
  '/about': {
    ar: ['عن DigZoom', 'تعرف على DigZoom وخدمات النمو الرقمي.'],
    en: ['About DigZoom', 'Learn about DigZoom and our digital growth services.'],
  },
  '/contact': {
    ar: ['تواصل مع DigZoom', 'تواصل مع فريق DigZoom للاستفسارات والخدمات.'],
    en: ['Contact DigZoom', 'Contact the DigZoom team for questions and services.'],
  },
  '/freebies': {
    ar: ['هدايا DigZoom المجانية | قوالب وصور ودليل تسويق', 'نزّل خلفيات منشورات وقوالب صور ودليل تسويق مجاني من إعداد DigZoom.'],
    en: ['Free DigZoom Gifts | Templates, Visuals and Marketing Guide', 'Download original social backgrounds and a free marketing checklist from DigZoom.'],
  },
};

export function pageMetadata(pathname: string, lang: 'ar' | 'en', product?: Product | null): Metadata {
  const productRoute = matchPath('/product/:id', pathname);
  const basePath = productRoute ? '/shop' : pathname;
  const [title, description] = (descriptions[basePath] ?? descriptions['/'])[lang];
  const isCurrentProduct = product && productRoute && Number(productRoute.params.id) === product.id;

  return {
    title: isCurrentProduct ? `${productTitle(product, lang)} | DigZoom` : title,
    description: isCurrentProduct ? productDescription(product, lang) || productLongDescription(product, lang) || description : description,
    canonical: `https://digzoom.com${pathname === '/' ? '' : pathname}`,
    image: metadataImage(isCurrentProduct ? product.image_url : undefined),
    locale: lang === 'ar' ? 'ar_SA' : 'en_US',
  };
}
