// Figma Page 2. The first asset in each row is the scene, followed by the slide indicators.
export const slides = [
  [
    'a2c02100938ce66d',
    '7ce922d274629390',
    'e2c9f923646ef2ee',
    '7bfe57dc19867cd6',
    '460f1923cb1a4b75',
  ],
  [
    '44f87f6572c66fbc',
    '48327777e78fdbb6',
    'a69b10011adb5a83',
    'a739b47f53f52646',
    'dec9364eb5f4c866',
  ],
  [
    '6c388d959dafec45',
    '4ee1cfdee802e916',
    '484153fa8a680323',
    'ffd979bfcbc3fd62',
    '2ccb298d3bba9163',
  ],
  [
    '78c9c4f24363f28c',
    '2707dfe9de76916e',
    '09cff702c9c372ad',
    '6671fbe11a61f378',
    'fb21d2274f584457',
  ],
];
export const image = (file, ext = 'png') =>
  '/assets/showroom/' + file + '.' + ext;
export const styles = [
  [
    'Modern Minimal',
    'Clean lines and matte finishes',
    'Hamlet',
    '7eccf1d0ccd9f041',
    -15.07,
  ],
  [
    'Classic & Timeless',
    'Soft blues and classic details',
    'Cottage',
    'b085b6dcdb528080',
    -11.35,
  ],
  [
    'Warm & Natural',
    'Oak grain and warm stone',
    'Cambridge',
    'c52b24e8081bb379',
    -15.6,
  ],
  [
    'Contemporary Luxury',
    'Deep tones and polished brass',
    'Craye',
    '5712ba647080ef5f',
    -9.57,
  ],
];
export const packages = [
  ['Cabinet Only', 'Start with the base and add your own top.', 'cabinet'],
  ['Vanity Combo', 'Pair your cabinet with a countertop and sink.', 'combo'],
  [
    'Complete Vanity Setup',
    'Add a mirror and lighting to your combo.',
    'complete',
  ],
];
export const scenes = {
  cabinet: [
    '149d3ec5ba84d567',
    '6fa007fb2d98a41d',
    '9d88c0b82cc9e632',
    '26403e300915a105',
    '4c41bf1028cbc4f8',
    'cc7f7b1b53477f70',
  ],
  combo: [
    '6dab30f86a7f7064',
    '9fed10044bc9606a',
    'bc7829b7514cf057',
    '40a881d6a749e406',
  ],
  complete: [
    'c52b24e8081bb379',
    '5c849cd5d32a78ce',
    '7eccf1d0ccd9f041',
    'b085b6dcdb528080',
  ],
};
export const surfaces = ['Sage tile', 'Marble', 'Walnut', 'Travertine'];
export const layers = [
  null,
  '57c40b48e5d3deb7',
  '1e9fd7957bf83f35',
  'b4c700a50a51cfb3',
];
export const environments = [
  'Sunlit travertine',
  'Coastal marble',
  'Urban loft',
  'Garden cottage',
];
// Preview inventory mirrors the approved 3.8 widths. No pricing or stock is inferred.
export const models = Object.entries({
  Hampton: [24, 30],
  Craye: [48, 60],
  Cambridge: [24, 30, 48],
  Hamlet: [30],
  Stafford: [24, 48],
  Cottage: [30, 48, 60],
}).flatMap(([collection, widths]) =>
  widths.map((width_in) => ({
    collection,
    width_in,
    id: collection.toLowerCase() + '-' + width_in,
  })),
);
export const finishes = {
  Hampton: 'Oak',
  Craye: 'Deep Blue',
  Cambridge: 'Oak',
  Hamlet: 'Black',
  Stafford: 'Grey',
  Cottage: 'Harbor Blue',
};
