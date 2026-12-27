// The original rail order is preserved. Each package now has all six collections. This is display
// eligibility only. Inventory, pricing and approved SKU data are separate.
const packages = new Map([
  [
    'cabinet',
    ['Hampton', 'Craye', 'Cambridge', 'Hamlet', 'Stafford', 'Cottage'],
  ],
  ['combo', ['Cambridge', 'Craye', 'Hamlet', 'Cottage', 'Hampton', 'Stafford']],
  [
    'complete',
    ['Cambridge', 'Craye', 'Hamlet', 'Cottage', 'Hampton', 'Stafford'],
  ],
]);

export function collectionsFor(models, mode) {
  const names = packages.get(mode);
  if (!names) throw new RangeError('Unknown showroom package');
  return names
    .map((collection) => ({
      collection,
      variants: models
        .filter((m) => m.collection === collection)
        .sort((a, b) => a.width_in - b.width_in),
    }))
    .filter((group) => group.variants.length);
}

export function resolveSelection(models, mode, id) {
  // Never substitute another width for an invalid or stale deep link.
  return (
    collectionsFor(models, mode)
      .flatMap((group) => group.variants)
      .find((model) => model.id === id) ?? null
  );
}

export function cabinetCandidates(model, stageWidth, forceFull = false) {
  const { mobile, primary, fallback } = model.files;
  return [
    !forceFull && stageWidth > 0 && stageWidth < 760 && mobile,
    primary,
    fallback,
  ].filter(Boolean);
}
