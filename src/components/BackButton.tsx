import React from 'react';

import { Button } from './Button';
import { useCloseWatcher } from './useCloseWatcher';

interface IBackButtonProps {
    className?: string;
    disabled?: boolean;
    onClick: () => void;
}

/** Leaves the current page, also with the back button of the system or Escape. */
export function BackButton({
    className,
    disabled,
    onClick,
}: IBackButtonProps): React.ReactElement<IBackButtonProps> {
    useCloseWatcher(onClick, !disabled);

    return (
        <Button className={className} onClick={onClick} disabled={disabled}>
            Zurück
        </Button>
    );
}
