import { ViewTransition, type ReactNode } from 'react';

export type gameMorphPart = 'surface' | 'status' | `${'away' | 'home'}-${'crest' | 'score'}`;

export const gameMorphName = (gameId: string, part: gameMorphPart) => `game-${gameId.replace(/[^\w-]/g, '_')}-${part}`;

interface gameMorphProps {
	gameId?: string;
	part: gameMorphPart;
	children: ReactNode;
}

const gameMorph = ({ gameId, part, children }: gameMorphProps) => (
	<ViewTransition
		name={gameId ? gameMorphName(gameId, part) : undefined}
		share={part === 'surface' ? 'game-morph-surface' : 'game-morph'}
		default='none'
	>
		{children}
	</ViewTransition>
);

export default gameMorph;
