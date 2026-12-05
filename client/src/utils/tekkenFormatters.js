export const LOCAL_API_BASE = 'http://localhost:3000';

const SPECIAL_NAMES = {
  jack7: 'Jack-7',
  devil_jin: 'Devil Jin',
  armor_king: 'Armor King',
  lucky_chloe: 'Lucky Chloe',
  master_raven: 'Master Raven'
};

const PALETTE = [
  '#dc3545',
  '#0d6efd',
  '#6f42c1',
  '#fd7e14',
  '#198754',
  '#0dcaf0',
  '#d63384',
  '#20c997'
];

export function formatCharacterName(slug) {
  if (!slug) return '';
  if (SPECIAL_NAMES[slug]) return SPECIAL_NAMES[slug];
  return slug
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getCharacterInitials(slug) {
  const formatted = formatCharacterName(slug);
  const words = formatted.split(/[\s-]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return formatted.slice(0, 2).toUpperCase();
}

export function getCharacterAccentColor(slug) {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = slug.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function parseFirstFrameNumber(value) {
  if (!value) return null;
  const match = String(value).match(/[+-]?\d+/);
  return match ? Number(match[0]) : null;
}

export function getBlockFrameBadgeClass(blockFrame) {
  const num = parseFirstFrameNumber(blockFrame);
  if (num === null) return 'bg-secondary';
  if (num >= 0) return 'bg-success';
  if (num >= -9) return 'bg-warning text-dark';
  return 'bg-danger';
}

export function getTotalDamage(damageStr) {
  if (!damageStr) return 0;
  return String(damageStr)
    .split(',')
    .map((part) => parseInt(part.trim(), 10))
    .filter((n) => !Number.isNaN(n))
    .reduce((acc, n) => acc + n, 0);
}

export function getSourceLabel(source) {
  switch (source) {
    case 'local-express-api':
      return 'API Local tekken-api (http://localhost:3000)';
    case 'local-json-fallback':
      return 'Respaldo local tekken-api/data/json (localhost:3000 no iniciado)';
    default:
      return 'Node.js Backend Local';
  }
}
