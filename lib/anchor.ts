// Anchors are stored as typed after the "After I…" prompt ("Pour my first coffee").
// Display them as a full phrase: "After I pour my first coffee".
export function anchorLabel(anchor: string): string {
  const trimmed = anchor.trim().replace(/^after\s+(i\s+)?/i, '');
  if (!trimmed) return '';
  return `After I ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
}
