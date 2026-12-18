import React from 'react';

import { Button } from './Button';

interface IBackButtonProps {
    className?: string;
    disabled?: boolean;
    onClick: () => void;
}

/** Leaves the current page. */
export function BackButton({
    className,
    disabled,
    onClick,
}: IBackButtonProps): React.ReactElement<IBackButtonProps> {
    return (
        <Button className={className} onClick={onClick} disabled={disabled}>
            Zurück
        </Button>
    );
}
