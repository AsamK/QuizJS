import React from 'react';
import { useSelector } from 'react-redux';

import { GameState } from '../api/IApiGame';
import {
    selectGame,
    selectQuiz,
    showCreateNewGame,
    showProfile,
    showTeam,
} from '../redux/actions/ui.actions';
import type { IGame } from '../redux/interfaces/IGame';
import type { IQuiz } from '../redux/interfaces/IQuiz';
import {
    gamesSelector,
    quizzesSelector,
    teamSelector,
    userSelector,
} from '../redux/selectors/entities.selectors';
import { showAllQuizzesSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { changeShowAllQuizzes, loadStartScreen } from '../redux/thunks';
import { displayUserName } from '../utils/userName';

import Avatar from './Avatar';
import { Button } from './Button';
import './Start.css';
import TeamCrest from './TeamCrest';
import { TeamInvites } from './TeamInvites';
import { Time } from './Time';
import { activateOnKey, useRefresh } from './utils';

interface IStartElementProps {
    game: IGame;
    onGameSelected: (gameId: number) => void;
}

function StartElement({
    game,
    onGameSelected,
}: IStartElementProps): React.ReactElement<IStartElementProps> {
    const select = () => onGameSelected(game.game_id);
    const yourCorrect = game.your_answers.filter(a => a === 0).length;
    const opponentCorrect = game.opponent_answers
        .slice(0, game.your_answers.length)
        .filter(a => a === 0).length;
    return (
        <div
            className="qd-start_entry"
            role="button"
            tabIndex={0}
            onClick={select}
            onKeyDown={activateOnKey(select)}
        >
            <div className="qd-start_entry_opponent">
                <Avatar
                    avatarCode={game.opponent.avatar_code}
                    avatarParts={game.opponent.avatar_parts}
                />
                {displayUserName(game.opponent.name)}
                <div className="qd-start_entry_info">
                    {game.state === GameState.ELAPSED
                        ? 'Abgelaufen'
                        : game.state === GameState.GAVE_UP
                          ? 'Aufgegeben'
                          : game.state === GameState.REQUESTED
                            ? game.your_turn
                                ? 'Anfrage'
                                : 'Warte auf Annahme'
                            : game.state === GameState.FINISHED
                              ? yourCorrect > opponentCorrect
                                  ? 'Gewonnen'
                                  : yourCorrect < opponentCorrect
                                    ? 'Verloren'
                                    : 'Unentschieden'
                              : null}
                </div>
            </div>
            <div className="qd-start_entry_points">
                {yourCorrect} - {opponentCorrect}
            </div>
            <div className="qd-start_entry_time">
                {game.timestamp ? (
                    <Time timestamp={game.timestamp} showSeconds={false} showDays={false} />
                ) : null}
            </div>
        </div>
    );
}

interface IStartQuizElementProps {
    quiz: IQuiz;
    onQuizSelected: (quizId: string) => void;
}

function StartQuizElement({
    quiz,
    onQuizSelected,
}: IStartQuizElementProps): React.ReactElement<IStartQuizElementProps> {
    const select = () => onQuizSelected(quiz.quiz_id);
    const yourCorrect = quiz.your_answers.answers.filter(a => a.answer === 0).length;
    const answersCount = quiz.your_answers.answers.length;
    return (
        <div
            className="qd-start_entry"
            role="button"
            tabIndex={0}
            onClick={select}
            onKeyDown={activateOnKey(select)}
        >
            <div className="qd-start_entry_opponent">
                {quiz.name}
                <div className="qd-start_entry_info"></div>
            </div>
            <div className="qd-start_entry_points">
                {yourCorrect}/{answersCount}
            </div>
            <div className="qd-start_entry_time">
                {quiz.pub_daterange.lower ? (
                    <Time
                        timestamp={new Date(quiz.pub_daterange.lower).getTime()}
                        showSeconds={false}
                        showDays={true}
                    />
                ) : null}
            </div>
        </div>
    );
}

function Start(): React.ReactElement {
    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadStartScreen());
    }, []);

    const games = useSelector(gamesSelector);
    const quizzes = useSelector(quizzesSelector);
    const user = useSelector(userSelector);
    const team = useSelector(teamSelector);
    const showAllQuizzes = useSelector(showAllQuizzesSelector);
    const onShowAllQuizzesChanged = React.useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) =>
            dispatch(changeShowAllQuizzes(e.target.checked)),
        [dispatch],
    );

    const onGameSelected = React.useCallback(
        (gameId: number | null) => dispatch(selectGame(gameId)),
        [dispatch],
    );
    const onNewGame = React.useCallback(() => dispatch(showCreateNewGame()), [dispatch]);
    const onQuizSelected = React.useCallback(
        (quizId: string | null) => dispatch(selectQuiz(quizId)),
        [dispatch],
    );
    const onShowProfile = React.useCallback(() => dispatch(showProfile()), [dispatch]);
    const onShowTeam = React.useCallback(() => dispatch(showTeam()), [dispatch]);

    const requestedGames = games
        .filter(game => game.your_turn && game.state === GameState.REQUESTED)
        .map(g => <StartElement key={g.game_id} game={g} onGameSelected={onGameSelected} />);
    const runningGames = games
        .filter(
            game =>
                game.your_turn &&
                (game.state === GameState.ACTIVE || game.state === GameState.NEW_RANDOM_GAME),
        )
        .map(g => <StartElement key={g.game_id} game={g} onGameSelected={onGameSelected} />);
    const waitingGames = games
        .filter(
            game =>
                !game.your_turn &&
                game.state !== GameState.FINISHED &&
                game.state !== GameState.ELAPSED &&
                game.state !== GameState.GAVE_UP,
        )
        .map(g => <StartElement key={g.game_id} game={g} onGameSelected={onGameSelected} />);
    const finishedGames = games
        .filter(
            game =>
                game.state === GameState.FINISHED ||
                game.state === GameState.GAVE_UP ||
                game.state === GameState.ELAPSED,
        )
        .map(g => <StartElement key={g.game_id} game={g} onGameSelected={onGameSelected} />);
    const newQuizElements = quizzes
        .filter(
            quiz => quiz.your_answers.finish_date == null && quiz.your_answers.answers.length === 0,
        )
        .map(quiz => (
            <StartQuizElement key={quiz.quiz_id} quiz={quiz} onQuizSelected={onQuizSelected} />
        ));
    const runningQuizElements = quizzes
        .filter(
            quiz => quiz.your_answers.finish_date == null && quiz.your_answers.answers.length > 0,
        )
        .map(quiz => (
            <StartQuizElement key={quiz.quiz_id} quiz={quiz} onQuizSelected={onQuizSelected} />
        ));
    const finishedQuizElements = quizzes
        .filter(quiz => quiz.your_answers.finish_date != null)
        .map(quiz => (
            <StartQuizElement key={quiz.quiz_id} quiz={quiz} onQuizSelected={onQuizSelected} />
        ));
    return (
        <div className="qd-start">
            Eingeloggt als:{' '}
            <span
                role="button"
                tabIndex={0}
                onClick={onShowProfile}
                onKeyDown={activateOnKey(onShowProfile)}
            >
                {user == null ? null : (
                    <Avatar avatarCode={user.avatar_code} avatarParts={user.avatar_parts} />
                )}
                {user ? displayUserName(user.name) : 'Unbekannt'}
            </span>
            {team == null ? null : (
                <>
                    {' ('}
                    <span
                        role="button"
                        tabIndex={0}
                        onClick={onShowTeam}
                        onKeyDown={activateOnKey(onShowTeam)}
                    >
                        <TeamCrest crest={team.crest} />
                        {team.name}
                    </span>
                    )
                </>
            )}
            <TeamInvites />
            <div className="qd-start_new-game">
                <Button onClick={onNewGame}>Neues Spiel starten</Button>
            </div>
            <div className="qd-start_running">
                {runningQuizElements}
                {runningGames}
            </div>
            {requestedGames.length === 0 ? null : (
                <div className="qd-start_requested">
                    <div className="qd-start_requested-title">Anfragen</div>
                    {requestedGames}
                </div>
            )}
            {waitingGames.length === 0 ? null : (
                <div className="qd-start_waiting">
                    <div className="qd-start_waiting-title">Warten auf</div>
                    {waitingGames}
                </div>
            )}
            <div className="qd-start_new-quizzes">
                <div className="qd-start_new-quizzes-title">
                    Neue Quizze
                    <label className="qd-start_quiz-filter">
                        <input
                            type="checkbox"
                            checked={showAllQuizzes}
                            onChange={onShowAllQuizzesChanged}
                        />
                        Alle
                    </label>
                </div>
                {newQuizElements}
            </div>
            {finishedGames.length === 0 && finishedQuizElements.length === 0 ? null : (
                <div className="qd-start_finished">
                    <div className="qd-start_finished-title">Beendete Spiele</div>
                    {finishedQuizElements}
                    {finishedGames}
                </div>
            )}
        </div>
    );
}

export default Start;
