import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiAvatarPart } from '../api/IApiAvatarPart';
import { showAvatarEditor } from '../redux/actions/ui.actions';
import { userSelector } from '../redux/selectors/entities.selectors';
import { useThunkDispatch } from '../redux/store';
import { updateAvatar } from '../redux/thunks';
import type { IAvatar } from '../utils/avatar';
import { resolveAvatar } from '../utils/avatar';

import Avatar from './Avatar';
import './AvatarEditor.css';
import type { IAvatarCatalogType } from './avatarRenderer';
import {
    createRandomAvatar,
    createStarterAvatar,
    loadAvatarCatalog,
    renderableAvatarParts,
} from './avatarRenderer';
import { BackButton } from './BackButton';
import { Button } from './Button';

const TYPE_LABELS: Record<string, string> = {
    Face: 'Gesicht',
    EyeLids: 'Augenlider',
    EyeIris: 'Augen',
    Eyebrows: 'Augenbrauen',
    Mouth: 'Mund',
    Hair: 'Haare',
    Moustache: 'Schnurrbart',
    Beard: 'Bart',
    Eyewear: 'Brille',
    Headgear: 'Kopfbedeckung',
    Accessories: 'Accessoire',
    Frame: 'Rahmen',
};

/** Chosen component and color per component type. */
type Selection = Record<string, { iID: string; cID: string }>;

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const COLOR_WORDS: Record<string, string> = {
    Skin: 'Haut',
    Hair: 'Haar',
    Eyes: 'Augen',
    Colour: '',
    Blue: 'Blau',
    Cyan: 'Cyan',
    DarkRed: 'Dunkelrot',
    Magenta: 'Magenta',
    Pink: 'Rosa',
    White: 'Weiß',
    Green: 'Grün',
    Orange: 'Orange',
    Red: 'Rot',
    Violet: 'Violett',
    Yellow: 'Gelb',
};

/** A readable color name, e.g. `Skin_3` → `Haut 3`, `ColourBlue` → `Blau`, `VIP_Red` → `VIP Rot`. */
function colorName(cID: string): string {
    return cID
        .split(/_|(?<=Colour)/)
        .map(word => COLOR_WORDS[word] ?? word)
        .filter(word => word !== '')
        .join(' ');
}

/** Step `delta` through `values`, wrapping around. */
function step<T>(values: T[], current: T, delta: number): T {
    const index = values.indexOf(current);
    return values[(index + delta + values.length) % values.length];
}

function toSelection(parts: IApiAvatarPart[]): Selection {
    const selection: Selection = {};
    for (const part of parts) {
        selection[part.tID] = { iID: part.iID, cID: part.cID ?? '' };
    }
    return selection;
}

function toParts(catalog: IAvatarCatalogType[], selection: Selection): IApiAvatarPart[] {
    return catalog.flatMap(type => {
        const chosen = selection[type.tID];
        return chosen ? [{ tID: type.tID, iID: chosen.iID, cID: chosen.cID }] : [];
    });
}

interface IStepperProps {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
}

function Stepper({ label, value, options, onChange }: IStepperProps): React.ReactElement {
    const values = options.map(o => o.value);
    return (
        <span className="qd-avatar-editor_stepper">
            <Button
                className="qd-avatar-editor_step"
                onClick={() => onChange(step(values, value, -1))}
            >
                ‹
            </Button>
            <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
                {options.map(o => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
            <Button
                className="qd-avatar-editor_step"
                onClick={() => onChange(step(values, value, 1))}
            >
                ›
            </Button>
        </span>
    );
}

/** The parts of an avatar; image, flag and default avatars have none. */
function partsOf(avatar: IAvatar): Promise<IApiAvatarPart[]> {
    return avatar.kind === 'parts' || avatar.kind === 'legacy'
        ? renderableAvatarParts(avatar)
        : Promise.resolve([]);
}

function AvatarEditor(): React.ReactElement {
    const user = useSelector(userSelector);
    const dispatch = useThunkDispatch();

    const [catalog, setCatalog] = React.useState<IAvatarCatalogType[] | null>(null);
    const [selection, setSelection] = React.useState<Selection | null>(null);
    const [saveState, setSaveState] = React.useState<SaveState>('idle');

    const userLoaded = user != null;
    React.useEffect(() => {
        if (!userLoaded) {
            return;
        }
        let current = true;
        // Start from the current avatar.
        Promise.all([
            loadAvatarCatalog(),
            partsOf(resolveAvatar(user.avatar_code, user.avatar_parts)),
        ]).then(
            ([loadedCatalog, initial]) => {
                if (current) {
                    setCatalog(loadedCatalog);
                    setSelection(toSelection(initial));
                }
            },
            () => current && setSaveState('error'),
        );
        return () => {
            current = false;
        };
        // Start once the user is known; later changes of the stored avatar (e.g.
        // after saving) must not reset the editor.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [userLoaded]);

    const onBack = React.useCallback(() => dispatch(showAvatarEditor(false)), [dispatch]);

    const parts = catalog && selection ? toParts(catalog, selection) : [];

    function change(type: IAvatarCatalogType, iID: string, cID?: string) {
        setSaveState('idle');
        setSelection(previous => {
            const next = { ...previous };
            if (iID === '') {
                delete next[type.tID];
                return next;
            }
            // A type that follows another type's color (beard → hair) starts with that color.
            const parent = catalog?.find(t => t.editorInherits.includes(type.tID));
            const parentColor = parent && previous?.[parent.tID]?.cID;
            const color =
                type.colors.length === 0
                    ? ''
                    : (cID ?? previous?.[type.tID]?.cID) ||
                      (parentColor && type.colors.includes(parentColor) ? parentColor : '') ||
                      type.fallbackColor ||
                      type.colors[0];
            next[type.tID] = { iID, cID: color };
            // Changing a color changes the types that follow it.
            if (cID != null) {
                for (const child of catalog ?? []) {
                    const current = next[child.tID];
                    if (
                        type.editorInherits.includes(child.tID) &&
                        current &&
                        child.colors.includes(cID)
                    ) {
                        next[child.tID] = { ...current, cID };
                    }
                }
            }
            return next;
        });
    }

    function replaceWith(create: () => Promise<IApiAvatarPart[]>) {
        create().then(
            created => {
                setSaveState('idle');
                setSelection(toSelection(created));
            },
            () => setSaveState('error'),
        );
    }

    /**
     * Resets step by step: an edited avatar to the stored avatar, the stored
     * avatar to the one from the avatar code, that one to no parts, and no
     * parts to the stored avatar again.
     */
    function clear() {
        replaceWith(async () => {
            const [storedParts, codeParts] = await Promise.all([
                partsOf(resolveAvatar(user?.avatar_code, user?.avatar_parts)),
                partsOf(resolveAvatar(user?.avatar_code, null)),
            ]);
            const isShown = (other: IApiAvatarPart[]) =>
                catalog != null &&
                JSON.stringify(toParts(catalog, toSelection(other))) === JSON.stringify(parts);
            if (isShown(codeParts)) {
                return codeParts.length > 0 ? [] : storedParts;
            }
            return isShown(storedParts) ? codeParts : storedParts;
        });
    }

    function save() {
        setSaveState('saving');
        dispatch(updateAvatar(parts)).then(
            () => setSaveState('saved'),
            () => setSaveState('error'),
        );
    }

    return (
        <div className="qd-avatar-editor">
            <BackButton onClick={onBack} />
            <h2>Avatar bearbeiten</h2>
            <div className="qd-avatar-editor_preview">
                <Avatar avatarCode={null} avatarParts={parts} />
            </div>
            {catalog && selection ? (
                <div className="qd-avatar-editor_parts">
                    {catalog.map(type => {
                        const chosen = selection[type.tID];
                        const label = TYPE_LABELS[type.tID] ?? type.tID;
                        return (
                            <div key={type.tID} className="qd-avatar-editor_part">
                                <span className="qd-avatar-editor_label">{label}</span>
                                <Stepper
                                    label={label}
                                    value={chosen?.iID ?? ''}
                                    options={[
                                        { value: '', label: '—' },
                                        ...type.items.map(item => ({
                                            value: item.iID,
                                            label: item.legacy
                                                ? `${item.name} (Legacy)`
                                                : item.name,
                                        })),
                                    ]}
                                    onChange={iID => change(type, iID)}
                                />
                                {type.colors.length > 0 && chosen ? (
                                    <Stepper
                                        label={`${label} Farbe`}
                                        value={chosen.cID}
                                        options={type.colors.map(cID => ({
                                            value: cID,
                                            label: colorName(cID),
                                        }))}
                                        onChange={cID => change(type, chosen.iID, cID)}
                                    />
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            ) : saveState === 'error' ? null : (
                <div>Lade…</div>
            )}
            <div className="qd-avatar-editor_actions">
                <Button dangerous disabled={!selection} onClick={clear}>
                    Leeren
                </Button>
                <Button disabled={!selection} onClick={() => replaceWith(createStarterAvatar)}>
                    Standard
                </Button>
                <Button disabled={!selection} onClick={() => replaceWith(createRandomAvatar)}>
                    Zufall
                </Button>
                <Button
                    highlighted
                    disabled={!selection || saveState === 'saving'}
                    showLoadingIndicator={saveState === 'saving'}
                    onClick={save}
                >
                    Speichern
                </Button>
            </div>
            {saveState === 'saved' ? (
                <div className="qd-avatar-editor_status">Gespeichert.</div>
            ) : saveState === 'error' ? (
                <div className="qd-avatar-editor_status qd-avatar-editor_status_error">
                    Fehler beim Laden oder Speichern des Avatars.
                </div>
            ) : null}
        </div>
    );
}

export default AvatarEditor;
