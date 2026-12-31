/** The offline test page embeds its files; everywhere else they have a URL. */
const embedded = (globalThis as { shAssets?: Record<string, string> }).shAssets;
export const asset = (path: string) => embedded?.[path] ?? path;
