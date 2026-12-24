import { connect } from 'react-redux';

import type { IAppStore } from '../redux/interfaces/IAppStore';
import {
    selectedGameCategory,
    selectedGameQuestionIndexForAnswersSelector,
    selectedGameQuestionSelector,
    selectedGameSelector,
    selectedGameStateSelector,
} from '../redux/selectors/ui.selectors';
import type { AppThunkDispatch } from '../redux/thunks';
import { nextQuestionSelectedGame, selectAnswerForSelectedGame } from '../redux/thunks';
import { quoteUserName } from '../utils/userName';

import type { IInterrogationDispatchProps, IInterrogationStateProps } from './Interrogation';
import { Interrogation } from './Interrogation';

const mapStateToProps = (state: IAppStore): IInterrogationStateProps => {
    const game = selectedGameSelector(state);
    const questionIndex = selectedGameQuestionIndexForAnswersSelector(state);
    const question = selectedGameQuestionSelector(state);
    const gameState = selectedGameStateSelector(state);

    return {
        answeredTimestamp: gameState.answeredTimestamp,
        answers: question
            ? [question.correct, question.wrong1, question.wrong2, question.wrong3]
            : ['', '', '', ''],
        category: selectedGameCategory(state),
        firstShownTimestamp: gameState.firstShownTimestamp,
        imageUrl: question ? question.image_url : undefined,
        opponentAnswerIndex:
            gameState.pendingSelectedAnswer == null ||
            !game ||
            questionIndex == null ||
            questionIndex >= game.opponent_answers.length
                ? null
                : game.opponent_answers[questionIndex],
        opponentName:
            gameState.pendingSelectedAnswer == null || !game
                ? null
                : quoteUserName(game.opponent.name),
        question: question ? question.question : '',
        showCorrectAnswerIndex: gameState.pendingSelectedAnswer == null ? null : 0,
        showSelectedAnswerIndex: gameState.pendingSelectedAnswer,
        timeLimit: question ? question.answer_time : null,
    };
};

const mapDispatchToProps = (dispatch: AppThunkDispatch): IInterrogationDispatchProps => {
    return {
        onAnswerClick: (answerIndex: number) => dispatch(selectAnswerForSelectedGame(answerIndex)),
        onContinueClick: () => dispatch(nextQuestionSelectedGame()),
    };
};

export default connect(mapStateToProps, mapDispatchToProps)(Interrogation);
