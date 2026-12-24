// How user names are shown. A name can be empty, which must stay recognizable as a name.

import { RANDOM_OPPONENT_NAME } from '../api/gameProgress';

/** A user name within a sentence or as a label: in quotes, unless it only stands in for one. */
export function quoteUserName(name: string): string {
    return name === RANDOM_OPPONENT_NAME ? name : `„${name}“`;
}

/** A user name that stands on its own, e.g. in a list: only an empty one is in quotes. */
export function displayUserName(name: string): string {
    return name.trim() === '' ? quoteUserName(name) : name;
}
