import type {Language} from './i18n';
import type {TipId} from '../content/first-run';

export function tipShareUrl(origin: string, tip: TipId, lang: Language) {
  const url = new URL('/first-run', origin);
  url.searchParams.set('tip', tip);
  url.searchParams.set('lang', lang);
  return url.toString();
}
export function tipShareLinks(title: string, text: string, url: string) {
  const message = `${title}\n${text}\n${url}`;
  return {
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(message)}`,
    sms: `sms:?body=${encodeURIComponent(message)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(message)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
  };
}
