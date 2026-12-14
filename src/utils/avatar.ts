import type { IApiAvatarPart } from '../api/IApiAvatarPart';

/**
 * Avatars come in two forms:
 *
 * A composed avatar is a list of parts (component type, component, color),
 * taken from the player's public profile. It takes precedence when present.
 *
 * The older avatar code is a string. A 10-digit code holds five 2-digit indices
 * in the order face, eyes, mouth, hair, hat (e.g. `0102059306`); each index
 * selects a set of composed-avatar parts. A code may instead be an image URL or
 * a locale (shown as that country's flag). Anything else means "no avatar",
 * which is shown as the default avatar.
 */

export const LEGACY_AVATAR_PARTS = ['face', 'eyes', 'mouth', 'hair', 'hat'] as const;

export type LegacyAvatarPart = (typeof LEGACY_AVATAR_PARTS)[number];

export type IAvatar =
    | { kind: 'parts'; parts: IApiAvatarPart[] }
    | ({ kind: 'legacy' } & Record<LegacyAvatarPart, number>)
    | { kind: 'image'; url: string }
    | { kind: 'flag'; country: string }
    | { kind: 'default' };

const LEGACY_CODE_PATTERN = /^\d{10}$/;
const LOCALE_PATTERN = /^[a-z]{2}_([A-Z]{2})$/;
const URL_PATTERN = /^https?:\/\//;

/** Parse an avatar code. Returns `null` for "no avatar". */
export function parseAvatarCode(avatarCode: string | null | undefined): IAvatar | null {
    if (!avatarCode) {
        return null;
    }
    if (LEGACY_CODE_PATTERN.test(avatarCode)) {
        const legacy = { kind: 'legacy' } as { kind: 'legacy' } & Record<LegacyAvatarPart, number>;
        for (const [i, part] of LEGACY_AVATAR_PARTS.entries()) {
            legacy[part] = Number(avatarCode.slice(i * 2, i * 2 + 2));
        }
        return legacy;
    }
    if (URL_PATTERN.test(avatarCode)) {
        return { kind: 'image', url: avatarCode };
    }
    const locale = LOCALE_PATTERN.exec(avatarCode);
    if (locale) {
        return { kind: 'flag', country: locale[1] };
    }
    return null;
}

/**
 * The avatar to show: the composed avatar if present, otherwise the avatar
 * code's, otherwise the default avatar.
 */
export function resolveAvatar(
    avatarCode: string | null | undefined,
    avatarParts: IApiAvatarPart[] | null | undefined,
): IAvatar {
    if (avatarParts != null && avatarParts.length > 0) {
        return { kind: 'parts', parts: avatarParts };
    }
    return parseAvatarCode(avatarCode) ?? { kind: 'default' };
}

/** A stable key for an avatar, e.g. to cache its rendering. */
export function avatarKey(avatar: IAvatar): string {
    switch (avatar.kind) {
        case 'parts':
            return avatar.parts.map(p => `${p.tID}:${p.iID}:${p.cID ?? ''}`).join('|');
        case 'legacy':
            return 'legacy:' + LEGACY_AVATAR_PARTS.map(part => avatar[part]).join(',');
        case 'image':
            return 'image:' + avatar.url;
        case 'flag':
            return 'flag:' + avatar.country;
        case 'default':
            return 'default';
    }
}
