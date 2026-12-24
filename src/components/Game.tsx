import React from 'react';
import { useSelector } from 'react-redux';

import { GameState } from '../api/IApiGame';
import { CATEGORIES_PER_ROUND, QUESTIONS_PER_ROUND } from '../consts';
import { selectGame, startPlaying } from '../redux/actions/ui.actions';
import { AnswerType } from '../redux/interfaces/IGameRoundState';
import { categoriesSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    selectedGameCategoryIndicesSelector,
    selectedGameCreateLoadingSelector,
    selectedGameExistsRunningGameWithPlayer,
    selectedGameGiveUpLoadingSelector,
    selectedGameIdSelector,
    selectedGameIsOutdatedSelector,
    selectedGameQuestionsSelector,
    selectedGameRoundStateSelector,
    selectedGameSelector,
    selectedGameShouldUpload,
    uploadRoundLoadingSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import {
    createGame,
    declineGame,
    giveUpGame,
    loadFriendsIfNeeded,
    loadGame,
    uploadRoundForSelectedGame,
} from '../redux/thunks';
import { isGameRunning } from '../redux/utils';
import { displayUserName, quoteUserName } from '../utils/userName';

import Avatar from './Avatar';
import { BackButton } from './BackButton';
import { Button } from './Button';
import { Chat } from './Chat';
import { FriendButton } from './FriendButton';
import './Game.css';
import GameRounds from './GameRounds';
import { Interrogation } from './Interrogation';
import { Modal } from './modals/Modal';
import { ModalDialog } from './modals/ModalDialog';
import { ModalDialogOptions } from './modals/ModalDialogOptions';
import { useRefresh } from './utils';

function Game(): React.ReactElement {
    const againButtonDisabled = useSelector(selectedGameExistsRunningGameWithPlayer);
    const game = useSelector(selectedGameSelector);
    const currentGameId = useSelector(selectedGameIdSelector);
    const gameRound = useSelector(selectedGameRoundStateSelector);
    const isGivingUp = useSelector(selectedGameGiveUpLoadingSelector);
    const isStartingNewGame = useSelector(selectedGameCreateLoadingSelector);
    const isUploading = useSelector(uploadRoundLoadingSelector);
    const isOutdated = useSelector(selectedGameIsOutdatedSelector);
    const shouldUpload = useSelector(selectedGameShouldUpload);
    const user = useSelector(userSelector);

    const dispatch = useThunkDispatch();
    const onBack = React.useCallback(() => dispatch(selectGame(null)), [dispatch]);
    const onDeclineGame = React.useCallback(
        (gameId: number) => dispatch(declineGame(gameId)),
        [dispatch],
    );
    const onGiveUp = React.useCallback(
        (gameId: number) => dispatch(giveUpGame(gameId)),
        [dispatch],
    );
    const onNewGame = React.useCallback(
        (userId: string) => dispatch(createGame(userId)),
        [dispatch],
    );
    const onPlay = React.useCallback(
        (gameId: number) => dispatch(startPlaying(gameId, Date.now())),
        [dispatch],
    );
    const requestGame = React.useCallback(
        (gameId: number) => dispatch(loadGame(gameId)),
        [dispatch],
    );
    const uploadGameState = React.useCallback(
        () => dispatch(uploadRoundForSelectedGame()),
        [dispatch],
    );

    React.useEffect(() => {
        if (currentGameId != null && !isUploading) {
            requestGame(currentGameId);
        }
    }, [currentGameId, isUploading, requestGame]);

    // The friends decide between the add and remove friend button.
    useRefresh(() => {
        dispatch(loadFriendsIfNeeded());
    }, []);

    const [showQuestion, setShowQuestion] = React.useState<[number, number] | null>(null);
    const [showPlayAgain, setShowPlayAgain] = React.useState(true);

    if (!game) {
        return <div>Loading game...</div>;
    }
    const yourCorrectAnswers = gameRound.reduce(
        (sum, r) => sum + r.yourAnswers.filter(a => a === AnswerType.CORRECT).length,
        0,
    );
    const opponentCorrectAnswers = gameRound.reduce(
        (sum, r) => sum + r.opponentAnswers.filter(a => a === AnswerType.CORRECT).length,
        0,
    );
    return (
        <div>
            <BackButton onClick={onBack} />
            <div className="qd-game_header">
                <div className="qd-game_user">
                    <Avatar
                        avatarCode={user ? user.avatar_code : null}
                        avatarParts={user?.avatar_parts}
                    />{' '}
                    Ich
                </div>
                <div className="qd-game_points">
                    {yourCorrectAnswers} - {opponentCorrectAnswers}
                </div>
                <div className="qd-game_user">
                    <Avatar
                        avatarCode={game.opponent.avatar_code}
                        avatarParts={game.opponent.avatar_parts}
                    />
                    {displayUserName(game.opponent.name)}
                </div>
            </div>
            <GameRounds
                gameRound={gameRound}
                onQuestionClick={(round, question) => setShowQuestion([round, question])}
            />
            <div className="qd-game_footer">
                {game.state !== GameState.FINISHED &&
                game.state !== GameState.GAVE_UP &&
                game.state !== GameState.ELAPSED ? null : (
                    <Button
                        className="qd-game_again"
                        onClick={() => onNewGame(game.opponent.user_id)}
                        showLoadingIndicator={isStartingNewGame}
                        disabled={isStartingNewGame || againButtonDisabled}
                    >
                        Nochmal
                    </Button>
                )}
                {isGameRunning(game) ? (
                    <Button
                        className="qd-game_give-up"
                        showLoadingIndicator={isGivingUp}
                        disabled={isGivingUp}
                        onClick={() => {
                            if (game.state === GameState.REQUESTED && game.your_turn) {
                                onDeclineGame(game.game_id);
                            } else {
                                onGiveUp(game.game_id);
                            }
                        }}
                    >
                        Aufgeben
                    </Button>
                ) : null}
                {shouldUpload ? (
                    <Button
                        className={'qd-game_play'}
                        showLoadingIndicator={isUploading}
                        onClick={() => uploadGameState()}
                        disabled={isUploading || isOutdated}
                    >
                        Upload
                    </Button>
                ) : (
                    <Button
                        className={'qd-game_play'}
                        showLoadingIndicator={isUploading && !game.your_turn}
                        onClick={() => onPlay(game.game_id)}
                        disabled={!game.your_turn || !isGameRunning(game) || isOutdated}
                    >
                        Spielen
                    </Button>
                )}
                <FriendButton userId={game.opponent.user_id} name={game.opponent.name} />
            </div>
            {game.opponent.user_id ? <Chat userId={game.opponent.user_id} /> : null}
            {showQuestion == null ? null : (
                <Modal onClose={() => setShowQuestion(null)}>
                    <ModalDialog>
                        <ShowQuestion
                            round={showQuestion[0]}
                            question={showQuestion[1]}
                        ></ShowQuestion>
                        <Button
                            className="qd-game_close-modal"
                            onClick={() => setShowQuestion(null)}
                        >
                            Schließen
                        </Button>
                    </ModalDialog>
                </Modal>
            )}
            {!showPlayAgain || againButtonDisabled ? null : (
                <Modal onClose={() => setShowPlayAgain(false)}>
                    <ModalDialog>
                        <ModalDialogOptions
                            title="Spiel beendet"
                            text={`Nochmal gegen ${quoteUserName(game.opponent.name)} spielen?`}
                            options={['Nein', { text: 'Nochmal spielen', highlighted: true }]}
                            onOptionClick={e => {
                                if (e === 1) {
                                    onNewGame(game.opponent.user_id);
                                }
                                setShowPlayAgain(false);
                            }}
                        />
                    </ModalDialog>
                </Modal>
            )}
        </div>
    );
}

function ShowQuestion({
    round,
    question: questionIndex,
}: {
    round: number;
    question: number;
}): React.ReactElement | null {
    const game = useSelector(selectedGameSelector);
    const gameQuestions = useSelector(selectedGameQuestionsSelector);
    const gameRound = useSelector(selectedGameRoundStateSelector);
    const catChoices = useSelector(selectedGameCategoryIndicesSelector);
    const categories = useSelector(categoriesSelector);
    if (!game || !gameQuestions || !catChoices || !categories) {
        return null;
    }

    const questionOffset =
        round * QUESTIONS_PER_ROUND * CATEGORIES_PER_ROUND +
        catChoices[round] * CATEGORIES_PER_ROUND;
    const question = gameQuestions[questionOffset + questionIndex];

    return (
        <Interrogation
            answeredTimestamp={0}
            showSelectedAnswerIndex={gameRound[round].yourAnswers[questionIndex] ?? null}
            showCorrectAnswerIndex={0}
            opponentAnswerIndex={gameRound[round].opponentAnswers[questionIndex] ?? null}
            question={question.question}
            answers={[question.correct, question.wrong1, question.wrong2, question.wrong3]}
            category={categories.get(question.cat_id)!}
            firstShownTimestamp={0}
            opponentName={quoteUserName(game.opponent.name)}
            timeLimit={0}
            imageUrl={question.image_url}
        ></Interrogation>
    );
}

export default Game;
