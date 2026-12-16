/** An icon a team can have in its crest. */
interface ICrestIcon {
    emoji: string;
    label: string;
}

/** A background color of a crest, with the start and end of its gradient. */
interface ICrestColor {
    from: string;
    to: string;
    label: string;
}

/** The icons by name. */
export const CREST_ICONS: Record<string, ICrestIcon> = {
    Icon_Teams_Cheese: { emoji: '🧀', label: 'Käse' },
    Icon_Teams_RubberDucky: { emoji: '🦆', label: 'Ente' },
    Icon_Teams_Apple: { emoji: '🍎', label: 'Apfel' },
    Icon_Teams_Cat: { emoji: '🐱', label: 'Katze' },
    Icon_Teams_Dog: { emoji: '🐶', label: 'Hund' },
    Icon_Teams_BookStack: { emoji: '📚', label: 'Bücher' },
    'Icon_Teams_Knife&Fork': { emoji: '🍴', label: 'Besteck' },
    Icon_Teams_Football: { emoji: '⚽', label: 'Fußball' },
    Icon_Teams_Lightbulb: { emoji: '💡', label: 'Glühbirne' },
    Icon_Teams_Fire: { emoji: '🔥', label: 'Feuer' },
};

/** The colors by name. */
export const CREST_COLORS: Record<string, ICrestColor> = {
    Crest_Red: { from: '#c3002f', to: '#ff4c50', label: 'Rot' },
    Crest_Orange: { from: '#e54810', to: '#ffb212', label: 'Orange' },
    Crest_Yellow: { from: '#f57700', to: '#fff24c', label: 'Gelb' },
    Crest_Green: { from: '#018014', to: '#b8dd00', label: 'Grün' },
    Crest_Blue: { from: '#2440c6', to: '#65caea', label: 'Blau' },
    Crest_Violet: { from: '#6017e5', to: '#d791fa', label: 'Violett' },
    Crest_Pink: { from: '#b40092', to: '#ff8fba', label: 'Pink' },
};
