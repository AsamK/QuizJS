import React from 'react';

import type { IApiCategory } from '../api/IApiCategory';
import { TIME_ELAPSED_ANSWER } from '../consts';
import { getRandomOrder, shuffleArray } from '../utils/utils';

import Answer, { AnswerState } from './Answer';
import { Button } from './Button';
import './Interrogation.css';
import ProgressBar from './ProgressBar';
import Question from './Question';

export interface IInterrogationStateProps {
    answers: [string, string, string, string];
    firstShownTimestamp: number | null;
    answeredTimestamp: number | null;
    timeLimit: number | null;
    category: IApiCategory | null;
    question: string;
    imageUrl?: string;
    showCorrectAnswerIndex: number | null;
    showSelectedAnswerIndex: number | null;
    opponentAnswerIndex: number | null;
    /** As shown at their answer, so the name of a user is already in quotes. */
    opponentName: string | null;
}
export interface IInterrogationDispatchProps {
    onAnswerClick?: (index: number) => void;
    onContinueClick?: () => void;
}

interface IInterrogationProps extends IInterrogationStateProps, IInterrogationDispatchProps {}

export function Interrogation({
    answers,
    category,
    imageUrl,
    question,
    showCorrectAnswerIndex,
    showSelectedAnswerIndex,
    onAnswerClick,
    onContinueClick,
    opponentAnswerIndex,
    opponentName,
    answeredTimestamp,
    timeLimit,
    firstShownTimestamp,
}: IInterrogationProps): React.ReactElement<IInterrogationProps> {
    const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

    const getElapsedSeconds = React.useCallback(
        function (): number {
            if (firstShownTimestamp == null) {
                return 0;
            }
            const endTimestamp = answeredTimestamp == null ? Date.now() : answeredTimestamp;
            return (endTimestamp - firstShownTimestamp) / 1000;
        },
        [answeredTimestamp, firstShownTimestamp],
    );

    const updateElapsedSeconds = React.useCallback(
        function (): boolean {
            if (timeLimit == null) {
                return false;
            }
            const nextElapsedSeconds = getElapsedSeconds();
            if (nextElapsedSeconds >= timeLimit) {
                onAnswerClick?.(TIME_ELAPSED_ANSWER);
            }
            if (nextElapsedSeconds < elapsedSeconds || nextElapsedSeconds - elapsedSeconds > 0.1) {
                setElapsedSeconds(nextElapsedSeconds);
            }
            return true;
        },
        [elapsedSeconds, getElapsedSeconds, onAnswerClick, timeLimit],
    );

    const timer = React.useRef<number | null>(null);
    React.useEffect(() => {
        function cleanUpTimer(): void {
            if (timer.current != null) {
                globalThis.cancelAnimationFrame(timer.current);
                timer.current = null;
            }
        }
        function handleTimer(): void {
            cleanUpTimer();
            if (updateElapsedSeconds()) {
                timer.current = globalThis.requestAnimationFrame(handleTimer);
            }
        }

        if (answeredTimestamp == null) {
            if (timer.current == null) {
                timer.current = globalThis.requestAnimationFrame(handleTimer);
            }
        } else {
            cleanUpTimer();
        }

        return cleanUpTimer;
    }, [
        firstShownTimestamp,
        answeredTimestamp,
        elapsedSeconds,
        timeLimit,
        onAnswerClick,
        updateElapsedSeconds,
    ]);

    // oxlint-disable-next-line react-hooks/exhaustive-deps
    const answerOrder = React.useMemo(() => getRandomOrder(4), [question]);

    const answerElements = answers.map((answer, i) => (
        <Answer
            key={i}
            state={
                showCorrectAnswerIndex !== i && i === showSelectedAnswerIndex
                    ? AnswerState.WRONG
                    : showCorrectAnswerIndex === i && i === showSelectedAnswerIndex
                      ? AnswerState.CORRECT
                      : showCorrectAnswerIndex === i && i !== showSelectedAnswerIndex
                        ? AnswerState.CORRECT_BUT_NOT_SELECTED
                        : AnswerState.NEUTRAL
            }
            answer={answer}
            info={opponentAnswerIndex === i ? (opponentName ?? undefined) : undefined}
            onClick={() => onAnswerClick?.(i)}
        />
    ));
    const progress =
        timeLimit == null
            ? 1
            : timeLimit <= 0
              ? 0
              : Math.max(0, (timeLimit - elapsedSeconds) / timeLimit);
    return (
        <div className="qd-interrogation">
            <div
                className="qd-interrogation_category"
                style={{ backgroundColor: category ? category.color : undefined }}
            >
                {category ? category.name : null}
            </div>
            <Question question={question} imageUrl={imageUrl} onClick={onContinueClick} />
            {shuffleArray(answerElements, answerOrder)}
            <ProgressBar progress={progress} />
            {/* Rendered empty until the question is answered, so the layout doesn't jump. */}
            {onContinueClick && (
                <div className="qd-interrogation_continue">
                    {showCorrectAnswerIndex != null && (
                        <Button type="button" onClick={onContinueClick}>
                            Weiter
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
