/** The mottos a team can choose from, by key. */
export const TEAM_MOTTOS: Record<string, string> = {
    teams_motto1: 'Wir wissen, dass wir nichts wissen',
    teams_motto2: 'Dabei sein ist alles',
    teams_motto3: 'Gemütliche Quiz-Familie',
    teams_motto4: 'Unnützes Wissen e.V.',
    teams_motto5: 'Veni, vidi, wissi',
    teams_motto6: 'Einer für alle, alle für einen',
    teams_motto7: 'Gemeinsam unschlagbar',
    teams_motto8: 'Keine Frage zu schwer',
    teams_motto9: 'Gedopte Gehirnjogger',
    teams_motto10: 'Quizzen ist Macht',
};

/** The text of a team's motto, or `null` if there is none or it is unknown. */
export function teamMottoText(motto: string | null): string | null {
    return (motto && TEAM_MOTTOS[motto]) || null;
}
