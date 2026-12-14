import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiAvatarPart } from '../api/IApiAvatarPart';
import { showAvatarEditor } from '../redux/actions/ui.actions';
import { userSelector } from '../redux/selectors/entities.selectors';
import { useThunkDispatch } from '../redux/store';
import { updateAvatar } from '../redux/thunks';
import { resolveAvatar } from '../utils/avatar';

import Avatar from './Avatar';
import './AvatarEditor.css';
import type { IAvatarCatalogType } from './avatarRenderer';
import { loadAvatarCatalog, renderableAvatarParts } from './avatarRenderer';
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
        const avatar = resolveAvatar(user.avatar_code, user.avatar_parts);
        // Start from the current avatar; image and flag avatars have no parts.
        const initialParts =
            avatar.kind === 'parts' || avatar.kind === 'legacy'
                ? renderableAvatarParts(avatar)
                : Promise.resolve([]);
        Promise.all([loadAvatarCatalog(), initialParts]).then(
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userLoaded]);

    const onBack = React.useCallback(() => dispatch(showAvatarEditor(false)), [dispatch]);

    const parts = catalog && selection ? toParts(catalog, selection) : [];

    function change(type: IAvatarCatalogType, iID: string, cID?: string) {
        setSaveState('idle');
        setSelection(previous => {
            const next = { ...previous };
            if (iID === '') {
                delete next[type.tID];
            } else {
                const color =
                    type.colors.length === 0
                        ? ''
                        : (cID ?? previous?.[type.tID]?.cID) ||
                          type.fallbackColor ||
                          type.colors[0];
                next[type.tID] = { iID, cID: color };
            }
            return next;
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
            <Button onClick={onBack}>Zurück</Button>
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
                                            label: item.name,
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
            ) : saveState !== 'error' ? (
                <div>Lade…</div>
            ) : null}
            <div className="qd-avatar-editor_actions">
                <Button
                    dangerous
                    disabled={!selection}
                    onClick={() => {
                        setSaveState('idle');
                        setSelection({});
                    }}
                >
                    Leeren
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
