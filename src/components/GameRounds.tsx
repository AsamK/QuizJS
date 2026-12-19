import type { CSSProperties } from 'react';
import React from 'react';

import type { IGameRoundState } from '../redux/interfaces/IGameRoundState';
import { AnswerType } from '../redux/interfaces/IGameRoundState';
import './GameRounds.css';
import { activateOnKey } from './utils';

export interface IGameRoundsStateProps {
    gameRound: IGameRoundState[];
    onQuestionClick: (round: number, question: number) => void;
}

const QuestionItem = ({
    color,
    label,
    onClick,
}: {
    color: CSSProperties['backgroundColor'];
    label: string;
    onClick: () => void;
}) => {
    return (
        <div
            className="qd-game-round_question-block"
            style={{ backgroundColor: color }}
            role="button"
            tabIndex={0}
            aria-label={label}
            onClick={onClick}
            onKeyDown={activateOnKey(onClick)}
        ></div>
    );
};

function getAnswerColor(answers: AnswerType[], index: number): CSSProperties['backgroundColor'] {
    switch (answers[index]) {
        case undefined:
            return 'lightgray';
        case AnswerType.CORRECT:
            return 'var(--color-correct)';
        case AnswerType.HIDDEN:
            return '#777';
        case AnswerType.WRONG1:
        case AnswerType.WRONG2:
        case AnswerType.WRONG3:
        case AnswerType.TIME_ELAPSED:
            return 'var(--color-wrong)';
        case AnswerType.INVALID:
            return 'blue';
    }
}

function isAnswerClickable(answers: AnswerType[], index: number): boolean {
    switch (answers[index]) {
        case undefined:
            return false;
        case AnswerType.CORRECT:
            return true;
        case AnswerType.HIDDEN:
            return false;
        case AnswerType.WRONG1:
        case AnswerType.WRONG2:
        case AnswerType.WRONG3:
        case AnswerType.TIME_ELAPSED:
        case AnswerType.INVALID:
            return true;
    }
}

function GameRounds({
    gameRound,
    onQuestionClick,
}: IGameRoundsStateProps): React.ReactElement<IGameRoundsStateProps> {
    const roundAnswerIndices = [0, 1, 2];
    const rounds = gameRound.map((round, r) => (
        <div className="qd-game-round" key={r}>
            <div className="qd-game-round_questions">
                {roundAnswerIndices.map(i => (
                    <QuestionItem
                        key={i}
                        onClick={() => {
                            if (isAnswerClickable(round.yourAnswers, i)) {
                                onQuestionClick(r, i);
                            }
                        }}
                        label={`Runde ${r + 1}, Frage ${i + 1}`}
                        color={getAnswerColor(round.yourAnswers, i)}
                    />
                ))}
            </div>
            <div className="qd-game-round_info">
                Runde:&nbsp;{r + 1}
                <div className="qd-game-round_category">
                    {round.category ? round.category.name : null}
                </div>
            </div>
            <div className="qd-game-round_questions">
                {roundAnswerIndices.map(i => (
                    <QuestionItem
                        key={i}
                        onClick={() => {
                            if (isAnswerClickable(round.opponentAnswers, i)) {
                                onQuestionClick(r, i);
                            }
                        }}
                        label={`Runde ${r + 1}, Frage ${i + 1}`}
                        color={getAnswerColor(round.opponentAnswers, i)}
                    />
                ))}
            </div>
        </div>
    ));

    return <div className="qd-game-rounds">{rounds}</div>;
}

export default GameRounds;
