/** One part of a composed avatar: component type, component and color names. */
export interface IApiAvatarPart {
    tID: string;
    iID: string;
    /** Empty or `null` when the part keeps its own colors. */
    cID: string | null;
}
