/**
 * Everdale Product Platform — Products
 */

import { ROSLIN_VARIANTS, VANITY_VARIANTS } from './variants.js';

export const PRODUCTS = [
  {
    id: 'everdale-vanity',
    familyId: 'freestanding-vanity',
    categoryId: 'bathroom-vanities',
    sellingCategory: 'combo',
    name: 'Everdale Bathroom Vanity Combo',
    slug: 'everdale-bathroom-vanity-combo',
    brand: 'Everdale Bath Studio',
    masterSku: '605-9531',
    badge: 'Combo',
    shortDescription:
      'Freestanding solid-wood leg vanity with engineered stone top, integrated basin, and soft-close drawer storage.',
    fullDescription:
      'The Everdale Vanity pairs restrained architectural shaker joinery with moisture-resistant painted MDF cabinetry and tapered solid wood legs. Each configuration is built around a 25 mm stone countertop with rectangular undermount basin, pre-drilled 4″ centerset faucet spread, full-extension undermount drawer glides, and removable interior accessory trays.',
    features: [
      'Solid wood tapered legs (104.8 mm) with painted MDF cabinet carcass',
      '25 mm stone countertop with integrated rectangular porcelain basin',
      'Pre-drilled 4″ centerset faucet holes (101.6 mm 3-hole spread)',
      '1 top false drawer + 2 full-extension soft-close undermount drawers',
      'Includes 2 modular removable interior accessory trays',
      'Matching 4″ (101.6 mm) tall stone backsplash included',
    ],
    materials: [
      {
        part: 'Cabinet Carcass & Drawer Fronts',
        spec: '18 mm moisture-cured painted MDF cabinet panels & 19 mm shaker fronts',
      },
      {
        part: 'Legs & Structural Support',
        spec: 'Solid hardwood tapered legs (104.8 mm height) finished to match body',
      },
      {
        part: 'Drawer Boxes & Organizers',
        spec: '12 mm natural wood-finished drawer walls with 9 mm recessed bottom and removable caddies',
      },
      {
        part: 'Countertop & Integrated Sink',
        spec: '25 mm engineered stone / natural marble slab with undermount porcelain basin',
      },
      {
        part: 'Hardware & Undermount Slides',
        spec: '140 mm machined metal pulls paired with concealed soft-close undermount glides',
      },
    ],
    careInstructions: [
      'Wipe painted wood and stone surfaces with a soft damp microfiber cloth and pH-neutral cleaner.',
      'Dry standing water along the backsplash seam and faucet collar after use.',
      'Avoid abrasive pads, acidic stone cleaners, or ammonia-based polishes on marble or brushed brass.',
    ],
    installationDetails: [
      'Cabinet carcass ships pre-assembled; countertop and 4″ backsplash install onto top supports.',
      'Plumbing clearance includes open rear cabinet wall access and top-drawer U-cutout around drain trap.',
      'Pre-drilled 4″ centerset (101.6 mm spread, 35 mm bore) accommodates standard two-handle centerset faucets.',
      'Faucet and pop-up drain are optional add-ons and are only included when selected in your configuration.',
    ],
    defaultVariantId: '31',
    defaultDepth: '19',
    allowedDepths: ['19'],
    defaultFinish: 'evergreen-fog',
    standardFinishes: ['evergreen-fog', 'matte-white', 'light-gray', 'midnight-blue', 'warm-beige'],
    defaultHardware: 'antique-brass',
    defaultCountertop: 'white-engineered-stone',
    defaultWall: 'microcement',
    defaultFloor: 'checker',
    defaultMirror: 'rectangle',
    defaultFrame: 'match-vanity',
    heroImage: '/assets/gallery/lifestyle_bathroom.webp',
    cardImage: '/assets/gallery/studio_front.jpg',
    pricingMode: 'configurable',
    purchaseEnabled: true,
    quoteEnabled: true,
    status: 'published',
    variants: VANITY_VARIANTS,
  },
  {
    id: 'roslin-series',
    familyId: 'freestanding-vanity',
    categoryId: 'bathroom-vanities',
    sellingCategory: 'series',
    name: 'St. Paul® Roslin Vanity Series',
    slug: 'st-paul-roslin-vanity-series',
    brand: 'St. Paul · Bath Studio',
    masterSku: 'MNW063730P1',
    badge: 'Series · Without Top',
    heroImage: '/assets/gallery/roslin/roslin_lifestyle.jpg',
    cardImage: '/assets/gallery/roslin/roslin_studio_front.jpg',
    shortDescription:
      'Skinny-shaker cabinet vanity without top featuring soft-close doors, maple ball-bearing drawers, and angled cutout base in 30″, 36″, and 48″.',
    fullDescription:
      'St. Paul® Roslin pairs slim contemporary shaker profiles with moisture-resistant thermofoil (RTF) finishes, matte black square-bar hardware, full-extension side-mount ball-bearing maple drawers, and concealed 6-way adjustable soft-close Euro hinges. Built at 21.73″D × 34.02″H to pair cleanly with standard 31″, 37″, or 49″ × 22″ vanity tops.',
    features: [
      'Skinny-shaker full-overlay doors & drawers in Deep Blue, Matte White, or Pearl Gray',
      'Concealed 110° soft-close 6-way adjustable European cup hinges',
      'Full-extension side-mount steel ball-bearing drawer glides on 5-piece maple boxes',
      'Cutout contoured plinth base (159 mm apron) + floor leveler glides',
      'Open plumbing rear cutout behind sink doors + rear particleboard drawer backing',
      '200 lbs (90.7 kg) structural load rating; countertop & faucet shown in 3D for preview',
    ],
    materials: [
      {
        part: 'Doors, Drawers & Exterior Face',
        spec: '19 mm RTF moisture-cured skinny-shaker fronts over rigid slab end panels',
      },
      {
        part: 'Cutout Plinth & Apron Base',
        spec: '159 mm sculpted front cutout leg apron with recessed lower plinth & leveling feet',
      },
      {
        part: 'Drawer Boxes & Glides',
        spec: 'Natural maple 5-piece drawer boxes on side-mount steel ball-bearing slides',
      },
      {
        part: 'Hinges & Hardware Pulls',
        spec: '128 mm matte black square U-bar pulls & 6-way cam-adjustable soft-close Euro hinges',
      },
    ],
    careInstructions: [
      'Clean cabinet surfaces using a soft lint-free cloth dampened with mild dish soap and warm water; dry immediately.',
      'Never use abrasive pads, bleach, ammonia, acetone, or silicone polishes on thermofoil surfaces.',
      'Wipe standing water near the open top rail seam and door edges after daily bathroom use.',
    ],
    installationDetails: [
      'Ships fully assembled as a vanity cabinet without top; supports standard 31″, 37″, or 49″ × 22″D tops.',
      'Open rear plumbing bay behind the sink doors eliminates back-panel field cutting around drain traps.',
      'Level cabinet using base glides before securing top mounting rail into wall studs with appropriate fasteners.',
      'Use spring release clips on ball-bearing glides for tool-free drawer removal during plumbing hookup.',
    ],
    defaultVariantId: '30',
    defaultDepth: '22',
    allowedDepths: ['22'],
    defaultFinish: 'deep-blue',
    standardFinishes: ['deep-blue', 'matte-white', 'pearl-gray'],
    defaultHardware: 'matte-black',
    defaultCountertop: 'white-engineered-stone',
    defaultWall: 'plaster-white',
    defaultFloor: 'carrara-tile',
    defaultMirror: 'round',
    defaultFrame: 'matte-black',
    pricingMode: 'configurable',
    purchaseEnabled: true,
    quoteEnabled: true,
    status: 'published',
    variants: ROSLIN_VARIANTS,
  },
  {
    id: 'kitchen-base-modular-sample',
    familyId: 'kitchen-base-cabinet',
    categoryId: 'kitchen-cabinets',
    name: 'Everdale Modular Kitchen Base Cabinet (Schema Template)',
    slug: 'everdale-kitchen-base-modular',
    brand: 'Everdale Kitchen Studio',
    masterSku: 'KB-ARCH-SAMPLE',
    badge: 'modular cabinetry',
    shortDescription: 'Standard 24-inch architectural kitchen base module data architecture.',
    fullDescription:
      'Architectural data model specification for future modular kitchen cabinetry. Unreleased and unpublished until certified factory CAD and manufacturing SKUs are onboarded.',
    features: [
      'Frameless 3/4-inch furniture board construction with full-extension tandem slides',
      'Adjustable 4.5-inch heavy-duty structural toe-kick system',
      'Modular compatibility with standard architectural kitchen counter depths',
    ],
    defaultVariantId: 'kb-36',
    pricingMode: 'quote-required',
    purchaseEnabled: false,
    quoteEnabled: true,
    status: 'draft',
    variants: [],
  },
];

export function getVariantHighlights(product, variant) {
  if (!product) return [];
  if (!variant) return product.features || [];
  if (product.id === 'roslin-series') {
    return [
      `${variant.baseWidthIn}″W (${variant.baseWidthMm} mm) × 21.73″D × 34.02″H freestanding vanity cabinet`,
      `${variant.doorCount === 1 ? '1 left hinged' : '2 center'} skinny-shaker soft-close ${variant.doorCount === 1 ? 'door' : 'doors'} + ${variant.drawerCount} maple drawers`,
      'Side-mount steel ball-bearing glides with quick-release drawer tabs',
      '6-way cam-adjustable 110° concealed European cup hinges & 128 mm bar pulls',
      `Open plumbing rear bay sized for ${variant.topWidthIn}″ × 22″D vanity top preview`,
      '200 lbs (90.7 kg) structural load rating with factory floor levelers',
    ];
  }
  const isDouble = variant.basinCount === 2;
  return [
    'Solid wood tapered legs (104.8 mm) with furniture-grade cabinet construction',
    `25 mm stone countertop with ${isDouble ? 'dual integrated rectangular basins' : 'integrated rectangular porcelain basin'}`,
    isDouble
      ? 'Dual 4″ centerset faucet drillings (two 3-hole 101.6 mm spreads)'
      : 'Pre-drilled 4″ centerset faucet holes (101.6 mm 3-hole spread)',
    isDouble
      ? '2 top false panels + 4 independent full-extension soft-close drawers'
      : '1 top false drawer + 2 full-extension soft-close undermount drawers',
    `Supports ${variant.trayCount} modular removable interior accessory trays in lower drawer(s)`,
    'Matching 4″ (101.6 mm) tall removable stone backsplash included',
  ];
}

export function getProducts(status = 'published') {
  if (!status) return PRODUCTS;
  return PRODUCTS.filter((p) => p.status === status);
}

export function getProductById(id) {
  return PRODUCTS.find((p) => p.id === id || p.slug === id) || null;
}

export function getProductsByCategory(categoryId, status = 'published') {
  return PRODUCTS.filter(
    (p) => p.categoryId === categoryId && (!status || p.status === status)
  );
}
