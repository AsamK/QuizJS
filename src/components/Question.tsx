import React from 'react';

import './Question.css';
import { activateOnKey } from './utils';

interface IQuestionProps {
    question: string;
    imageUrl?: string;
    onClick?: () => void;
}

const Question = ({ question, imageUrl, onClick }: IQuestionProps) => {
    const className = imageUrl ? 'qd-question with-image' : 'qd-question';
    const content = (
        <>
            <span className="qd-question_text">{question}</span>
            {imageUrl && <img className="qd-question_image" src={imageUrl} alt="Bild zur Frage" />}
        </>
    );
    if (!onClick) {
        return <div className={className}>{content}</div>;
    }
    return (
        <div
            className={className}
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={activateOnKey(onClick)}
        >
            {content}
        </div>
    );
};

export default Question;
