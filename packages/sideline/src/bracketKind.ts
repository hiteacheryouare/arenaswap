import type { BracketGame, BracketKind } from './bracket';

const proPlayoffLabels: Partial<Record<BracketGame['league'], RegExp>> = {
	nfl: /\b(?:wild card|divisional|championship|super bowl)\b/i,
	nba: /^(?:(?:east|west)\s+(?:1st round|semifinals|finals)|nba finals)\b/i,
	nhl: /^(?:(?:east|west)\s+(?:1st round|2nd round|final)|stanley cup final)\b/i,
	mlb: /\b(?:alwc|nlwc|alds|nlds|alcs|nlcs|world series|wild card|division series|championship series)\b/i,
};

// Quirk: The NBA play-in, the NBA Cup and the Pro Bowl all arrive as postseason games, so a pro
// league's playoff bracket is recognised by its round names.
export const bracketKindOf = (game: BracketGame): BracketKind | null => {
	switch (game.league) {
		case 'ncaaf':
			return game.collegeTitleRound ? 'cfp' : null;
		case 'ncaab':
		case 'ncaaw':
			return game.isPostseason && game.collegeSeeded ? game.league : null;
		case 'nfl':
		case 'nba':
		case 'nhl':
		case 'mlb':
			return game.isPostseason && game.postseasonLabel && proPlayoffLabels[game.league]?.test(game.postseasonLabel) ? game.league : null;
		default:
			return null;
	}
};
