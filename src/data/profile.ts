/**
 * Single source of truth for identity, links and SEO.
 * Everything else that changes often lives in src/data/*.json.
 */
export const profile = {
  name: 'Muhammad Caesar Rifqi',
  shortName: 'M. Caesar Rifqi',
  /** What he goes by, and what the site is named for. */
  preferredName: 'Caesar',
  initials: 'MCR',
  jobTitle: {
    en: 'Software Engineer & Game Developer',
    id: 'Software Engineer & Game Developer',
  },
  email: 'muhammadcaesarrifqi@gmail.com',
  location: {
    city: 'Bandung',
    region: 'West Java',
    country: 'ID',
    countryName: 'Indonesia',
    timeZone: 'Asia/Jakarta',
    timeZoneLabel: 'WIB',
  },
  university: 'Telkom University',
  site: 'https://caesar.is-a.dev',
  avatar: 'https://github.com/itzcaesar.png',
  socials: [
    { id: 'github', label: 'GitHub', handle: '@itzcaesar', url: 'https://github.com/itzcaesar' },
    { id: 'email', label: 'Email', handle: 'muhammadcaesarrifqi@gmail.com', url: 'mailto:muhammadcaesarrifqi@gmail.com' },
  ],
} as const;

export const emailHref = `mailto:${profile.email}`;
