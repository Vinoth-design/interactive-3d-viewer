/**
 * Reusable Product Detail Page (PDP) Template Registry
 * Uses the migrated Everdale PDP layout as the unified template across
 * Everdale (Vanity with Top) and St. Paul® Roslin (Cabinet Only Series).
 */

export const PDP_TEMPLATES = {
  'everdale-vanity': {
    id: 'everdale-vanity',
    routePath: '/products/everdale-vanity',
    routeAliases: ['/everdale', '/products/everdale-bathroom-vanity-combo'],
    shortName: 'Everdale',
    seriesLabel: 'Vanity with Top',
    sellingCategory: 'combo',
    defaultWidth: '31',
    supportedWidths: ['24', '31', '37', '49', '61'],
    aiStarterPrompts: [
      'Style a 49″ navy vanity with brass hardware under $1,400',
      'Switch to night mood & open top drawer',
      'Recommend a compact 24″ spa setup',
      'Pair Carrara marble with an arched gold mirror',
    ],
  },
  'roslin-series': {
    id: 'roslin-series',
    routePath: '/products/roslin-series',
    routeAliases: ['/roslin', '/products/st-paul-roslin-vanity-series'],
    shortName: 'Roslin',
    seriesLabel: 'Cabinet Only',
    sellingCategory: 'series',
    defaultWidth: '30',
    supportedWidths: ['30', '36', '48'],
    aiStarterPrompts: [
      'Configure a 36″ Deep Blue Roslin cabinet',
      'Switch to night mood & open doors and drawers',
      'Show Pearl Gray 48″ Roslin with round matte black mirror',
      'What Roslin cabinet fits under $450?',
    ],
  },
};

export const PDP_SWITCH_PRODUCTS = [
  PDP_TEMPLATES['everdale-vanity'],
  PDP_TEMPLATES['roslin-series'],
];

export function getPdpTemplate(productId = 'everdale-vanity') {
  return PDP_TEMPLATES[productId] || PDP_TEMPLATES['everdale-vanity'];
}

export function resolveProductIdFromPathname(pathname = '') {
  const normalized = String(pathname || '').trim().toLowerCase().replace(/\/+$/, '');
  if (!normalized || normalized === '/') return null;

  for (const tpl of Object.values(PDP_TEMPLATES)) {
    if (tpl.routePath.toLowerCase() === normalized) return tpl.id;
    if (tpl.routeAliases?.some((alias) => alias.toLowerCase() === normalized)) {
      return tpl.id;
    }
  }
  return null;
}
