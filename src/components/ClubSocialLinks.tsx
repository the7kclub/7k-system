import {useLanguage, translate as t} from "../lib/i18n";
import {CLUB_SOCIAL_URLS} from "../lib/links";
import {StravaLogo} from "./StravaLogo";

function InstagramIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>;
}
function FacebookIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 21v-8h2.7l.4-3.1H14V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.1H8V13h2.7v8H14Z"/></svg>;
}

export function ClubSocialLinks() {
  useLanguage();
  const links = [
    {key: "instagram", label: t("Инстаграм"), icon: <InstagramIcon/>},
    {key: "facebook", label: t("Фэйсбүүк"), icon: <FacebookIcon/>},
    {key: "strava", label: t("Страва"), icon: <StravaLogo/>},
  ] as const;
  return <nav className="club-socials" aria-label={t("Клубын сошиал хаягууд")}>
    {links.filter(link => CLUB_SOCIAL_URLS[link.key]).map(link => (
      <a key={link.key} className="club-social-link" href={CLUB_SOCIAL_URLS[link.key]} target="_blank" rel="noopener noreferrer" aria-label={link.label}>
        {link.icon}<span className="club-social-tooltip" aria-hidden="true">{link.label}</span>
      </a>
    ))}
  </nav>;
}
