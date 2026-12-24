/** A place name from a shared link: letters of any alphabet, digits, spaces and a few marks only, kept short. */
export function cleanPlaceName(raw: string | null): string {
  return (raw ?? "").replace(/[^\p{L}\p{N} .,'’()-]/gu, "").trim().slice(0, 60);
}
