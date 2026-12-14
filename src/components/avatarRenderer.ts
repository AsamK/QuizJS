import type { IApiAvatarPart } from '../api/IApiAvatarPart';
import type { IAvatar } from '../utils/avatar';
import { avatarKey, LEGACY_AVATAR_PARTS } from '../utils/avatar';

/*
 * Composes avatars as SVG from the avatar parts in `assets/avatar/avatar-data.json`.
 *
 * The data describes a fixed list of slots (layers in drawing order, with their
 * box on a canvas whose origin is the avatar's center). A component type
 * ("Hair") owns some slots; a component ("Hair_4") names one sprite per owned
 * slot. Gray parts of a sprite are colorized with a two-color gradient (see
 * `colorize`). Some slots inherit the color of another type (eyelids always use
 * the skin color). A mask slot clips the slots inside it (the eyeballs clip the
 * irises). A type's `default` component and color form the default avatar.
 * `legacy` maps each index of a 10-digit avatar code to a list of components.
 *
 * Some components are rigged: instead of a single sprite, a slot shows several
 * transformed sprite layers.
 *
 * A sprite is a stack of flat-colored shapes. Its coordinates span the sprite's
 * full rect, scaled to a width of 200. Each shape is a list of closed polygons
 * drawn as smooth curves through their points.
 */

type Box = [number, number, number, number];

interface IAvatarSlot {
    name: string;
    box: Box;
    /** Whether a slot no component type owns is shown; owned slots show when they get a sprite. */
    enabled: boolean;
    /** Fixed sprite of a slot no component type owns (e.g. the eyeball). */
    sprite: string | null;
    type?: string;
    part?: number;
    /** Drawn with its own colors, never colorized. */
    static?: boolean;
    /** Index of the mask slot that clips this slot. */
    mask?: number;
    isMask?: boolean;
    showMaskGraphic?: boolean;
}

interface IAvatarType {
    fallbackColor: string | null;
    /** Component and color of the default avatar. */
    default?: [string, string | null];
    /** Slots that always take this type's color. */
    inherits?: number[];
    /** Slots that take this type's color when they have none of their own. */
    inheritsIfMissing?: number[];
    /** Colors a component of this type can take; empty if it keeps its own colors. */
    palette: string[];
    /** Chance that a random avatar gets a random component of this type instead of the first. */
    randomProbability: number;
    /** Component and color of this type in the starter avatar. */
    starter: [string | null, string | null];
    /** Types whose color follows this type's color when editing. */
    editorInherits?: string[];
}

/**
 * A layer of a rigged part: its sprite, the size of its box, whether the sprite
 * keeps its aspect ratio in the box, its own color (or `null` to keep the
 * sprite's colors), its opacity and the matrix `[a, b, c, d, e, f]` from the
 * box (origin top-left, y down) to the avatar canvas.
 */
type RigLayer = [
    string,
    number,
    number,
    boolean,
    string | null,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
];

interface IAvatarItem {
    type: string;
    sprites: (string | null)[];
    /** Display name. */
    name?: string;
    /** Kept for older avatars; not picked for new or random avatars. */
    legacy?: boolean;
    /**
     * Conditions to own this component: 0 free, 1 VIP, 2 arena level, 3 purchase,
     * 4 unlock. Missing means free.
     */
    requirements?: number[];
    /** Per slot part index: layers that replace the part's sprite. */
    rigs?: Record<string, RigLayer[]>;
}

/** Flat (x, y) point list of a closed polygon. */
type Polygon = number[];

/**
 * A shape: its fill (`#rrggbb`, or a gray level 0–1 that is colorized), its
 * opacity and its polygons.
 */
type SpriteShape = [string | number, number, Polygon[]];

interface IAvatarSprite {
    /** Aspect ratio (width / height) of the full sprite. */
    a: number;
    /** Shapes, bottom first. */
    l: SpriteShape[];
}

/** Width of a sprite in its own coordinates. */
const SPRITE_WIDTH = 200;

interface IAvatarData {
    view: Box;
    slots: IAvatarSlot[];
    types: Record<string, IAvatarType>;
    items: Record<string, IAvatarItem>;
    /** [r1, g1, b1, r2, g2, b2, grey1, grey2], channels 0–1. */
    colors: Record<string, number[]>;
    /** Colors only VIP users can choose. */
    vipColors: string[];
    sprites: Record<string, IAvatarSprite>;
    /** Per legacy part, per index: [component, color] pairs. */
    legacy: [string, string | null][][][];
}

let assets: Promise<IAvatarData> | null = null;

function loadAssets(): Promise<IAvatarData> {
    if (assets == null) {
        assets = import(
            /* webpackChunkName: "avatar-data" */ '../assets/avatar/avatar-data.json'
        ).then(m => m.default as unknown as IAvatarData);
        assets.catch(() => {
            assets = null;
        });
    }
    return assets;
}

export type RenderableAvatar = IAvatar & { kind: 'parts' | 'legacy' | 'default' };

/** The parts of a 10-digit avatar code. Indices without parts add nothing. */
function legacyParts(data: IAvatarData, avatar: IAvatar & { kind: 'legacy' }): IApiAvatarPart[] {
    return LEGACY_AVATAR_PARTS.flatMap((part, i) =>
        (data.legacy[i][avatar[part]] ?? []).map(([iID, cID]) => ({
            tID: data.items[iID].type,
            iID,
            cID,
        })),
    );
}

/** The parts to draw. */
function avatarParts(data: IAvatarData, avatar: RenderableAvatar): IApiAvatarPart[] {
    switch (avatar.kind) {
        case 'parts':
            return avatar.parts;
        case 'legacy':
            return legacyParts(data, avatar);
        case 'default':
            return Object.entries(data.types).flatMap(([tID, type]) =>
                type.default ? [{ tID, iID: type.default[0], cID: type.default[1] }] : [],
            );
    }
}

/**
 * Colorize a gray level `g` (0–1): black → color 1 below `grey1`, color 1 →
 * color 2 up to `grey2`, then color 2 → white.
 */
function colorize(g: number, color: number[]): string {
    const [r1, g1, b1, r2, g2, b2, grey1, grey2] = color;
    let from: number[];
    let to: number[];
    let t: number;
    if (g < grey1) {
        from = [0, 0, 0];
        to = [r1, g1, b1];
        t = g / grey1;
    } else if (g <= grey2) {
        from = [r1, g1, b1];
        to = [r2, g2, b2];
        t = (g - grey1) / (grey2 - grey1);
    } else {
        from = [r2, g2, b2];
        to = [1, 1, 1];
        t = grey2 < 1 ? (g - grey2) / (1 - grey2) : 0;
    }
    return hexColor(from.map((c, i) => c + (to[i] - c) * t));
}

function hexColor(rgb: number[]): string {
    return `#${rgb
        .map(c =>
            Math.round(Math.min(1, Math.max(0, c)) * 255)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;
}

function num(value: number): string {
    return String(Math.round(value * 100) / 100);
}

/** Path data of a closed Catmull-Rom curve through the polygon's points. */
function smoothPath(polygon: Polygon): string {
    const n = polygon.length / 2;
    const x = (i: number) => polygon[((i + n) % n) * 2];
    const y = (i: number) => polygon[((i + n) % n) * 2 + 1];
    let d = `M${x(0)} ${y(0)}`;
    for (let i = 0; i < n; i++) {
        const c = [
            x(i) + (x(i + 1) - x(i - 1)) / 6,
            y(i) + (y(i + 1) - y(i - 1)) / 6,
            x(i + 1) - (x(i + 2) - x(i)) / 6,
            y(i + 1) - (y(i + 2) - y(i)) / 6,
            x(i + 1),
            y(i + 1),
        ];
        d += `C${c.map(num).join(' ')}`;
    }
    return `${d}Z`;
}

/** The fill of a shape: gray levels, or with a color the red channel, are colorized. */
function shapeFill(fill: string | number, color: number[] | null): string {
    if (color == null) {
        return typeof fill === 'number' ? hexColor([fill, fill, fill]) : fill;
    }
    return colorize(
        typeof fill === 'number' ? fill : Number.parseInt(fill.slice(1, 3), 16) / 255,
        color,
    );
}

/** Resolve which sprite and color every slot shows. */
function slotContents(
    data: IAvatarData,
    parts: IApiAvatarPart[],
): ({ sprite: string | null; rig: RigLayer[] | null; color: number[] | null } | null)[] {
    const chosen = new Map<string, { item: IAvatarItem; color: string | null }>();
    for (const part of parts) {
        const item = data.items[part.iID];
        if (item != null) {
            chosen.set(item.type, {
                item,
                color: part.cID && data.colors[part.cID] ? part.cID : null,
            });
        }
    }
    const inherited = new Map<number, { color: string; always: boolean }>();
    for (const [type, { color }] of chosen) {
        if (color == null) {
            continue;
        }
        for (const slot of data.types[type]?.inherits ?? []) {
            inherited.set(slot, { color, always: true });
        }
        for (const slot of data.types[type]?.inheritsIfMissing ?? []) {
            if (!inherited.has(slot)) {
                inherited.set(slot, { color, always: false });
            }
        }
    }
    return data.slots.map((slot, index) => {
        if (slot.type == null) {
            return slot.enabled && slot.sprite
                ? { sprite: slot.sprite, rig: null, color: null }
                : null;
        }
        const entry = chosen.get(slot.type);
        if (entry == null) {
            return null;
        }
        const name = entry.item.sprites[slot.part ?? 0];
        const sprite = name && data.sprites[name] != null ? name : null;
        const rig = entry.item.rigs?.[String(slot.part ?? 0)] ?? null;
        if (sprite == null && rig == null) {
            return null;
        }
        let colorName = entry.color;
        const inherit = inherited.get(index);
        if (inherit && (inherit.always || colorName == null)) {
            colorName = inherit.color;
        }
        colorName ??= data.types[slot.type]?.fallbackColor ?? null;
        const color = !slot.static && colorName != null ? data.colors[colorName] : null;
        return { sprite, rig, color: color ?? null };
    });
}

function compose(data: IAvatarData, parts: IApiAvatarPart[]): string {
    const [viewX, viewY, viewW, viewH] = data.view;
    const defs: string[] = [];
    const body: string[] = [];

    for (const [index, content] of slotContents(data, parts).entries()) {
        if (content == null) {
            continue;
        }
        const slot = data.slots[index];
        const placements: {
            sprite: IAvatarSprite;
            transform: string;
            color: number[] | null;
            opacity: number;
        }[] = [];
        if (content.sprite != null) {
            const sprite = data.sprites[content.sprite];
            // Fit the full sprite into the slot's box keeping its aspect ratio.
            const [bx, by, bw, bh] = slot.box;
            const w = bw / bh > sprite.a ? bh * sprite.a : bw;
            const h = bw / bh > sprite.a ? bh : bw / sprite.a;
            placements.push({
                sprite,
                opacity: 1,
                transform: `translate(${num(bx + (bw - w) / 2 - viewX)} ${num(
                    by + (bh - h) / 2 - viewY,
                )}) scale(${(w / SPRITE_WIDTH).toFixed(4)})`,
                color: content.color,
            });
        }
        for (const [name, w, h, preserveAspect, colorName, opacity, ...matrix] of content.rig ??
            []) {
            const sprite = data.sprites[name];
            if (sprite == null) {
                continue;
            }
            let fit: string;
            if (preserveAspect) {
                const fw = w / h > sprite.a ? h * sprite.a : w;
                const fh = w / h > sprite.a ? h : w / sprite.a;
                fit = `translate(${num((w - fw) / 2)} ${num((h - fh) / 2)}) scale(${(
                    fw / SPRITE_WIDTH
                ).toFixed(4)})`;
            } else {
                fit = `scale(${(w / SPRITE_WIDTH).toFixed(4)} ${(
                    (h * sprite.a) /
                    SPRITE_WIDTH
                ).toFixed(4)})`;
            }
            placements.push({
                sprite,
                transform: `translate(${-viewX} ${-viewY}) matrix(${matrix.join(' ')}) ${fit}`,
                opacity,
                color: colorName == null ? null : (data.colors[colorName] ?? null),
            });
        }
        const shapes = (fill: (shape: SpriteShape, color: number[] | null) => string) =>
            placements
                .map(
                    ({ sprite, transform, color, opacity: layerOpacity }) =>
                        `<g transform="${transform}"${
                            layerOpacity < 1 ? ` opacity="${layerOpacity}"` : ''
                        }>${sprite.l
                            .map(shape => {
                                const opacity = shape[1] < 1 ? ` fill-opacity="${shape[1]}"` : '';
                                return `<path d="${shape[2].map(smoothPath).join('')}" fill="${fill(shape, color)}"${opacity}/>`;
                            })
                            .join('')}</g>`,
                )
                .join('');

        if (slot.isMask) {
            defs.push(`<mask id="m${index}">${shapes(() => '#fff')}</mask>`);
            if (slot.showMaskGraphic === false) {
                continue;
            }
        }
        const mask = slot.mask == null ? '' : ` mask="url(#m${slot.mask})"`;
        body.push(`<g${mask}>${shapes((shape, color) => shapeFill(shape[0], color))}</g>`);
    }
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${viewH}">` +
        `<defs>${defs.join('')}</defs>${body.join('')}</svg>`
    );
}

const rendered = new Map<string, Promise<string | null>>();

/**
 * Render a composed, 10-digit-code or default avatar as a square SVG image.
 * Resolves to a data URL, or `null` if the avatar has no drawable parts.
 */
export function renderAvatar(avatar: RenderableAvatar): Promise<string | null> {
    const key = avatarKey(avatar);
    let result = rendered.get(key);
    if (result == null) {
        result = loadAssets().then(data => {
            const parts = avatarParts(data, avatar);
            return parts.length > 0
                ? `data:image/svg+xml,${encodeURIComponent(compose(data, parts))}`
                : null;
        });
        result.catch(() => rendered.delete(key));
        rendered.set(key, result);
    }
    return result;
}

/** Component types in the order an editor lists them. */
const EDITOR_TYPE_ORDER = [
    'Face',
    'EyeLids',
    'EyeIris',
    'Eyebrows',
    'Mouth',
    'Hair',
    'Moustache',
    'Beard',
    'Eyewear',
    'Headgear',
    'Accessories',
    'Frame',
];

export interface IAvatarCatalogType {
    tID: string;
    /** Components of this type. */
    items: { iID: string; name: string; legacy: boolean }[];
    /** Colors a component of this type can take; empty if it keeps its own colors. */
    colors: string[];
    /** Color used when a component has none. */
    fallbackColor: string | null;
    /** Types whose color follows this type's color. */
    editorInherits: string[];
}

/** The component types with their components and colors, for editing an avatar. */
export async function loadAvatarCatalog(): Promise<IAvatarCatalogType[]> {
    const data = await loadAssets();
    return EDITOR_TYPE_ORDER.filter(tID => data.types[tID] != null).map(tID => ({
        tID,
        items: Object.entries(data.items)
            .filter(([, item]) => item.type === tID)
            .map(([iID, item]) => ({ iID, name: item.name ?? iID, legacy: item.legacy ?? false })),
        colors: data.types[tID].palette,
        fallbackColor: data.types[tID].fallbackColor,
        editorInherits: data.types[tID].editorInherits ?? [],
    }));
}

/** The parts a composed, 10-digit-code or default avatar is drawn from. */
export async function renderableAvatarParts(avatar: RenderableAvatar): Promise<IApiAvatarPart[]> {
    return avatarParts(await loadAssets(), avatar);
}

/**
 * Give the types that follow another type's color (lips, beard, …) that color,
 * if it is one of their own colors.
 */
function applyEditorInheritedColors(data: IAvatarData, parts: IApiAvatarPart[]): IApiAvatarPart[] {
    const byType = new Map(parts.map(part => [part.tID, part]));
    return parts.map(part => {
        const parent = Object.entries(data.types).find(
            ([tID, type]) => type.editorInherits?.includes(part.tID) && byType.has(tID),
        );
        const color = parent && byType.get(parent[0])?.cID;
        return color && data.types[part.tID]?.palette.includes(color)
            ? { ...part, cID: color }
            : part;
    });
}

/**
 * The starter avatar: per type its starter component (often "none") and color.
 * It replaces an empty or default avatar when saving.
 */
export async function createStarterAvatar(): Promise<IApiAvatarPart[]> {
    const data = await loadAssets();
    const parts = Object.entries(data.types).flatMap(([tID, type]) => {
        const [iID, cID] = type.starter;
        return iID != null && data.items[iID] != null ? [{ tID, iID, cID: cID ?? '' }] : [];
    });
    return applyEditorInheritedColors(data, parts);
}

function randomEntry<T>(values: T[]): T {
    return values[Math.floor(Math.random() * values.length)];
}

/**
 * A random avatar from the components and colors a user without VIP or
 * purchases owns. Per type, with the type's random probability a random
 * component, otherwise the type's first one (often "none").
 */
export async function createRandomAvatar(): Promise<IApiAvatarPart[]> {
    const data = await loadAssets();
    const vipColors = new Set(data.vipColors);
    const parts = Object.entries(data.types).flatMap(([tID, type]) => {
        const candidates = Object.entries(data.items)
            .filter(
                ([, item]) =>
                    item.type === tID &&
                    !item.legacy &&
                    (item.requirements ?? []).every(condition => condition === 0),
            )
            .map(([candidate]) => candidate);
        if (candidates.length === 0) {
            return [];
        }
        const iID =
            Math.random() <= type.randomProbability ? randomEntry(candidates) : candidates[0];
        const colors = type.palette.filter(color => !vipColors.has(color));
        return [{ tID, iID, cID: colors.length > 0 ? randomEntry(colors) : '' }];
    });
    return applyEditorInheritedColors(data, parts);
}
