// Accent- and case-insensitive form for the local name filter: "  Café " → "cafe".
export function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
