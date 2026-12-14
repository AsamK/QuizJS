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

function Placeholder(): React.ReactElement {
    return (
        <svg className="qd-avatar_image" viewBox="0 0 100 100" aria-hidden="true">
            <g fill="#c8ccd4">
                <circle cx={50} cy={36} r={22} />
                <path d="M10 100 Q10 64 50 64 Q90 64 90 100 Z" />
            </g>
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
