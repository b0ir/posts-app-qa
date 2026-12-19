// Lengths are counted in Unicode code points, as the API and Postgres varchar(n) do:
// an emoji counts as one, not as the two UTF-16 units of String.length.
export function codePointLength(value: string): number {
  // eslint-disable-next-line @typescript-eslint/no-misused-spread -- code points are the unit on purpose (see above)
  return [...value].length;
}

export function truncateToCodePoints(value: string, maxLength: number): string {
  // eslint-disable-next-line @typescript-eslint/no-misused-spread -- code points are the unit on purpose (see above)
  return [...value].slice(0, maxLength).join('');
}
