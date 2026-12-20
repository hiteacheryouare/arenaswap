import type { Game } from '@arenaswap/core/types';
import { seasonLabelText } from './gameCardShared';
import { useDisplayLocale, useT } from './i18nContext';

interface heroBracketButtonProps {
	game: Game;
	onOpen: () => void;
}

const heroBracketButton = ({ game, onOpen }: heroBracketButtonProps) => {
	const t = useT();
	const round = seasonLabelText(game, t, useDisplayLocale());
	return (
		<button
			type='button'
			className='gd-hero-bracket'
			aria-label={round ? t('bracket.openRound', { round }) : t('bracket.open')}
			onClick={onOpen}
		>
			<i className='bi bi-diagram-2' aria-hidden='true' />
			<span>{round ?? t('bracket.open')}</span>
		</button>
	);
};

export default heroBracketButton;
