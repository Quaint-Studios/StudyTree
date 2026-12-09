export const AVATAR_TONES = ['brand', 'info', 'warning', 'neutral'] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

export function getInitials(name: string, email?: string): string {
  const source = name.trim() || email?.trim() || 'ST';
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function getAvatarTone(seed: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
