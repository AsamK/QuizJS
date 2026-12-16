import React from 'react';
import { useSelector } from 'react-redux';

import { STORAGE_KEY_COOKIE } from '../consts';
import { cookieLoaded } from '../redux/actions/ui.actions';
import { MainView } from '../redux/MainView';
import { refreshLoadingSelector } from '../redux/selectors/entities.selectors';
import { loggedInSelector, mainViewSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { forgotPassword, login, refreshCurrentView } from '../redux/thunks';

import './App.css';
import { Button } from './Button';
import CategorySelection from './CategorySelection';
import CreateUser from './CreateUser';
import Friend from './Friend';
import Game from './Game';
import GameInterrogation from './GameInterrogation';
import Login from './Login';
import NewGame from './NewGame';
import Profile from './Profile';
import AvatarEditor from './AvatarEditor';
import QuizGame from './QuizGame';
import QuizInterrogation from './QuizInterrogation';
import Start from './Start';
import Team from './Team';
import TeamEditor from './TeamEditor';
import TeamSearch from './TeamSearch';
import { useGameNotifications } from './useGameNotifications';

function App(): React.ReactElement {
    const isRefreshing = useSelector(refreshLoadingSelector);
    const loggedIn = useSelector(loggedInSelector);
    const mainView = useSelector(mainViewSelector);

    const dispatch = useThunkDispatch();

    const [createNewAccount, setCreateNewAccount] = React.useState(false);

    useGameNotifications(loggedIn);

    React.useEffect(() => {
        const cookie = localStorage.getItem(STORAGE_KEY_COOKIE);
        if (cookie) {
            dispatch(cookieLoaded(cookie));
        }
    }, [dispatch]);

    let content;

    if (loggedIn) {
        content = renderContent(mainView);
        content = (
            <>
                <Button
                    className="qd-app_refresh"
                    onClick={() => dispatch(refreshCurrentView())}
                    showLoadingIndicator={isRefreshing}
                    disabled={isRefreshing}
                >
                    Refresh
                </Button>
                {content}
            </>
        );
    } else {
        content = createNewAccount ? (
            <div>
                <CreateUser />
                <Button onClick={() => setCreateNewAccount(false)}>
                    Bestehendes Konto verwenden
                </Button>
            </div>
        ) : (
            <div>
                <Login
                    onLogin={(name, password) => {
                        dispatch(login(name, password)).catch((e: unknown) => {
                            // Auth failures are surfaced as a popup by the thunk;
                            // only a genuine transport error (no popup) reaches
                            // here and needs a generic message.
                            if (e == null || typeof e !== 'object' || !('popup_mess' in e)) {
                                alert('Fehler bei der Verbindung zum Server.');
                            }
                        });
                    }}
                />
                <Button
                    onClick={() => {
                        const email = globalThis.prompt(
                            'Gib die E-Mail-Adresse deines Kontos ein, um dein Passwort zurückzusetzen:',
                        );
                        if (email != null && email.trim() !== '') {
                            dispatch(forgotPassword(email.trim()));
                        }
                    }}
                >
                    Passwort vergessen?
                </Button>
                <Button onClick={() => setCreateNewAccount(true)}>Neues Konto erstellen</Button>
            </div>
        );
    }
    return <div className="qd-app">{content}</div>;
}

function renderContent(mainView: MainView): React.ReactNode {
    switch (mainView) {
        case MainView.CREATE_GAME:
            return <NewGame />;
        case MainView.PROFILE:
            return <Profile />;
        case MainView.FRIEND:
            return <Friend />;
        case MainView.TEAM:
            return <Team />;
        case MainView.TEAM_EDITOR:
            return <TeamEditor />;
        case MainView.TEAM_SEARCH:
            return <TeamSearch />;
        case MainView.AVATAR_EDITOR:
            return <AvatarEditor />;
        case MainView.START:
            return <Start />;
        case MainView.GAME:
            return <Game />;
        case MainView.QUIZ:
            return <QuizGame />;
        case MainView.SELECT_CATEGORY:
            return <CategorySelection />;
        case MainView.GAME_INTERROGATION:
            return <GameInterrogation />;
        case MainView.QUIZ_INTERROGATION:
            return <QuizInterrogation />;
    }
}

export default App;
