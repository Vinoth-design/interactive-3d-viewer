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
    name: 'Everdale Vanity with Top',
    slug: 'everdale-bathroom-vanity-combo',
    brand: 'Everdale Bath Studio',
    masterSku: '605-9531',
    badge: 'Vanity with top',
    shortDescription:
      'Clean lines, tapered legs and practical drawer storage. Choose your size and finish, then explore the details in 3D.',
    fullDescription:
      'Everdale combines a freestanding design with practical drawer storage and a coordinating vanity top with rectangular undermount porcelain basin. Explore the available finishes and fixtures to create a combination that suits your bathroom.',
    features: [
      'Tapered solid wood legs (104.8 mm) and painted MDF cabinet construction',
      '25 mm stone top with undermount rectangular porcelain basin',
      'Pre-drilled 4″ centerset faucet spacing (3-hole, 101.6 mm spread)',
      '1 top false drawer and 2 full-extension soft-close undermount drawers',
      'Includes removable interior accessory trays in lower drawer',
      'Matching 4″ (101.6 mm) stone backsplash included when selected',
    ],
    materials: [
      {
        part: 'Cabinet and fronts',
        spec: '18 mm painted MDF cabinet panels paired with 19 mm shaker drawer fronts.',
      },
      {
        part: 'Legs and base',
        spec: 'Solid wood tapered legs (104.8 mm height) finished to match the cabinet.',
      },
      {
        part: 'Drawers',
        spec: 'Full-extension soft-close undermount glides with natural wood drawer boxes and removable trays.',
      },
      {
        part: 'Top and sink',
        spec: '25 mm stone vanity top paired with an undermount porcelain rectangular basin.',
      },
      {
        part: 'Hardware',
        spec: '140 mm machined metal pulls finished in your selected hardware tone.',
      },
    ],
    careInstructions: [
      'Wipe with a soft cloth and a mild cleaner recommended for painted wood or stone surfaces.',
      'Dry standing water along the backsplash seam and faucet collar promptly.',
      'Follow product care guidance before using stone sealers or specialist metal cleaners.',
    ],
    installationDetails: [
      'Cabinet ships with removable countertop and optional 4″ backsplash for top installation.',
      'Rear cabinet plumbing cutout and top-drawer trap notch provide drain clearance.',
      'Pre-drilled 4″ centerset spacing (101.6 mm) fits standard two-handle centerset faucets.',
      'Faucet and pop-up drain are optional and included only when selected in your configuration.',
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
    name: 'St. Paul® Roslin Vanity Cabinet',
    slug: 'st-paul-roslin-vanity-series',
    brand: 'St. Paul · Bath Studio',
    masterSku: 'MNW063730P1',
    badge: 'Cabinet only',
    heroImage: '/assets/gallery/roslin/roslin_lifestyle.jpg',
    cardImage: '/assets/gallery/roslin/roslin_studio_front.jpg',
    shortDescription:
      'Slim shaker styling with door and drawer storage. Choose a size and finish to suit your bathroom.',
    fullDescription:
      'Roslin brings slim shaker styling to a cabinet with practical door and drawer storage. Choose the size and finish that suit your space, then pair it with a compatible vanity top of your choice. Top, faucet and mirror shown in the styled preview are not included.',
    features: [
      'Slim shaker full-overlay doors and drawers in Deep Blue, Matte White, or Pearl Gray',
      'Concealed 110° soft-close 6-way adjustable European cup hinges',
      'Full-extension side-mount ball-bearing glides with quick-release clips on maple drawer boxes',
      'Cutout plinth base (159 mm apron) with leveling glides where equipped',
      'Open rear plumbing bay behind sink doors for drain and supply access',
      '200 lb (90.7 kg) maximum cabinet load rating per manufacturer care guide',
    ],
    materials: [
      {
        part: 'Cabinet and fronts',
        spec: 'Slim-shaker thermofoil (RTF) door and drawer fronts paired with rigid side panels.',
      },
      {
        part: 'Legs and base',
        spec: 'Integrated contoured plinth apron base (159 mm height) with floor levelers.',
      },
      {
        part: 'Drawers',
        spec: 'Maple 5-piece drawer boxes riding on side-mount steel ball-bearing glides.',
      },
      {
        part: 'Hardware',
        spec: 'Factory-supplied 128 mm matte black square bar pulls and soft-close Euro hinges.',
      },
    ],
    careInstructions: [
      'To clean doors or cabinet, use a soft cloth and non-abrasive cleaners that do not contain solvents.',
      'Dry standing water along the upper rail and door edges promptly.',
      'Follow the manufacturer Use & Care Guide before using cleaning products on doors or hardware.',
    ],
    installationDetails: [
      'Ships assembled as a cabinet only without top; compatible with standard 22″D tops matching your cabinet width (+1″ top width).',
      'Fasten rear top mounting rail into wall studs with appropriate fasteners prior to setting a vanity top.',
      'Open rear plumbing bay eliminates back-panel field cutting around sink traps and shutoff valves.',
      'Use plastic spring clips on ball-bearing glides for tool-free drawer removal during plumbing installation.',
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
    'Tapered solid wood legs (104.8 mm) with painted MDF cabinet construction',
    `25 mm stone top with ${isDouble ? 'dual undermount porcelain basins' : 'undermount rectangular porcelain basin'}`,
    isDouble
      ? 'Dual 4″ centerset faucet drillings (two 3-hole 101.6 mm spreads)'
      : 'Pre-drilled 4″ centerset faucet spacing (101.6 mm 3-hole spread)',
    isDouble
      ? '2 top false panels and 4 full-extension soft-close drawers'
      : '1 top false drawer and 2 full-extension soft-close undermount drawers',
    `Includes ${variant.trayCount} modular removable interior accessory trays in lower ${variant.basinCount === 2 ? 'drawers' : 'drawer'}`,
    'Matching 4″ (101.6 mm) removable stone backsplash included when selected',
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
