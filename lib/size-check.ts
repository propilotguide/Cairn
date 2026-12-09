// The size check: Cairn's core rule is "make it small enough that it can't fail."
export const TINY_LIMIT_MINUTES = 2;

export type SizeCheck =
  | { ok: true }
  | { ok: false; message: string; ideas: string[] };

export function checkSize(estMinutes: number | null | undefined): SizeCheck {
  if (!estMinutes || estMinutes <= TINY_LIMIT_MINUTES) return { ok: true };

  return {
    ok: false,
    message: `That's about ${estMinutes} minutes. Start with something under ${TINY_LIMIT_MINUTES} minutes. You can still log the full version.`,
    ideas: [
      'Do only the first step',
      'One rep, one line or one minute',
      'Set it up, but don’t do it yet',
    ],
  };
}
