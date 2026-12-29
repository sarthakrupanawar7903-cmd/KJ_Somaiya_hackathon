export const caliperVariants = [
  { journal: 24.87, minimum: 24.90, maximum: 25.10 },
  { journal: 25.04, minimum: 24.95, maximum: 25.05 },
];

export const shaftFeatures = [
  { id: 'shoulder', center: -1.37, width: .5, diameter: 36 },
  { id: 'journal', center: -.14, width: 1.95 },
  { id: 'tip', center: 1.3, width: .95, diameter: 18 },
];

export const unitsPerMillimeter = .03;

export function updateCaliper(variant, position, requestedOpening) {
  const feature = shaftFeatures.find(item => Math.abs(position - item.center) <= item.width / 2 - .08);
  const diameter = feature?.id === 'journal' ? caliperVariants[variant].journal : feature?.diameter;
  const opening = Math.max(diameter ?? 0, requestedOpening);
  return {
    position,
    opening,
    feature: feature?.id,
    contact: diameter !== undefined && opening === diameter,
  };
}
