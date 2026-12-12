import { combineReducers } from 'redux';

import * as entitiesReducers from './reducers/entities.reducers';
import * as uiReducers from './reducers/ui.reducers';

const entities = combineReducers(entitiesReducers);

const ui = combineReducers(uiReducers);

export const rootReducer = combineReducers({
    entities,
    ui,
});
