import React from 'react';

import { useCloseWatcher } from '../useCloseWatcher';

import './Modal.css';

interface IModalProps {
    children: React.ReactNode;
    /**
     * Called when the user closes the modal with a click outside, the back button of the
     * system or Escape.
     */
    onClose: () => void;
}

export const Modal = ({ children, onClose }: IModalProps): React.ReactElement<IModalProps> => {
    useCloseWatcher(onClose);

    return (
        <div className="qd-modal">
            <div className="qd-modal-backdrop" role="presentation" onClick={onClose}></div>
            {children}
        </div>
    );
};
