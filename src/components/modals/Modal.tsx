import React from 'react';

import { useCloseWatcher } from '../useCloseWatcher';

import './Modal.css';

interface IModalProps {
    children: React.ReactNode;
    /** Called when the user closes the modal with the back button of the system or Escape. */
    onClose: () => void;
}

export const Modal = ({ children, onClose }: IModalProps): React.ReactElement<IModalProps> => {
    useCloseWatcher(onClose);

    return (
        <div className="qd-modal">
            <div className="qd-modal-backdrop"></div>
            {children}
        </div>
    );
};
