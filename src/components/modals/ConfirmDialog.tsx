import React from 'react';

import { Modal } from './Modal';
import { ModalDialog } from './ModalDialog';
import { ModalDialogOptions } from './ModalDialogOptions';

interface IConfirmDialogProps {
    title: string;
    text: string;
    /** Text of the button that confirms. */
    confirm: string;
    dangerous?: boolean;
    onConfirm: () => void;
    /** Called when the dialog is done, confirmed or not. */
    onClose: () => void;
}

/** Asks before doing something. */
export function ConfirmDialog({
    title,
    text,
    confirm,
    dangerous,
    onConfirm,
    onClose,
}: IConfirmDialogProps): React.ReactElement<IConfirmDialogProps> {
    return (
        <Modal onClose={onClose}>
            <ModalDialog>
                <ModalDialogOptions
                    title={title}
                    text={text}
                    options={['Abbrechen', { text: confirm, dangerous, highlighted: !dangerous }]}
                    onOptionClick={option => {
                        if (option === 1) {
                            onConfirm();
                        }
                        onClose();
                    }}
                />
            </ModalDialog>
        </Modal>
    );
}
