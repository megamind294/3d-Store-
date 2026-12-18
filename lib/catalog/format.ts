export function formatPrice(priceGrosz: number) {
  return `${(priceGrosz / 100).toLocaleString('pl-PL')} zł`;
}
