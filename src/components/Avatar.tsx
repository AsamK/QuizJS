import React from 'react';

import type { IApiAvatarPart } from '../api/IApiAvatarPart';
import { avatarKey, resolveAvatar } from '../utils/avatar';

import './Avatar.css';
import { renderAvatar } from './avatarRenderer';

interface IAvatarProps {
    avatarCode: string | null;
    avatarParts?: IApiAvatarPart[] | null;
}

function flagEmoji(country: string): string {
    return String.fromCodePoint(...[...country].map(c => 0x1f1e6 + c.codePointAt(0)! - 65));
}

/**
 * A simplified drawing of the default avatar, shown while an avatar's data loads
 * or when it can't be rendered. It uses the canvas of the rendered avatars, so
 * the face doesn't move or resize once they replace it.
 */
function Placeholder(): React.ReactElement {
    return (
        <svg className="qd-avatar_image" viewBox="0 0 244 244" aria-hidden="true">
            <circle cx={121.5} cy={130} r={65.5} fill="#4688e4" />
            <path
                d="M60.7 118C66 148 94 164 121.5 164S177 148 182.3 118A62 62 0 1 1 60.7 118Z"
                fill="#3665dc"
            />
            <ellipse cx={121.5} cy={110} rx={48} ry={43} fill="#4d97e7" />
            <ellipse cx={121.5} cy={108} rx={38} ry={30} fill="#58b0ed" />
            {[98, 146].map(x => (
                <g key={x}>
                    <circle cx={x} cy={133.5} r={21} fill="#f1d6bf" />
                    <circle cx={x} cy={131.5} r={19} fill="#fcf4ee" />
                </g>
            ))}
            {[100, 144].map(x => (
                <g key={x}>
                    <circle cx={x} cy={134.5} r={14} fill="#24788b" />
                    <path d={`M${x - 13} 139.5a14 14 0 0 0 26 0Z`} fill="#4bc4d6" />
                    <circle cx={x} cy={134.5} r={7.5} />
                    <circle cx={x - 5} cy={129.5} r={3} fill="#99f9df" />
                </g>
            ))}
        </svg>
    );
}

function Avatar({ avatarCode, avatarParts }: IAvatarProps): React.ReactElement<IAvatarProps> {
    const avatar = resolveAvatar(avatarCode, avatarParts);
    const key = avatarKey(avatar);
    const [image, setImage] = React.useState<{ key: string; url: string | null } | null>(null);

    React.useEffect(() => {
        if (avatar.kind === 'image' || avatar.kind === 'flag') {
            return;
        }
        let current = true;
        renderAvatar(avatar).then(
            url => current && setImage({ key, url }),
            () => current && setImage({ key, url: null }),
        );
        return () => {
            current = false;
        };
        // The key identifies the avatar; the object itself is recreated every render.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    let content: React.ReactElement;
    if (avatar.kind === 'image') {
        content = <img className="qd-avatar_image" src={avatar.url} alt="" />;
    } else if (avatar.kind === 'flag') {
        content = (
            <span className="qd-avatar_image qd-avatar_flag">{flagEmoji(avatar.country)}</span>
        );
    } else if (image != null && image.key === key && image.url != null) {
        content = <img className="qd-avatar_image" src={image.url} alt="" />;
    } else {
        content = <Placeholder />;
    }
    return <span className="qd-avatar">{content}</span>;
}

export default Avatar;
