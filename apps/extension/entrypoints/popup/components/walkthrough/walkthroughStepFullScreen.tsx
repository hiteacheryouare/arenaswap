import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { teamLogoOnColor } from '@arenaswap/core/constants';
import Crest from '@arenaswap/ui/src/components/crest';
import { i18n } from '#i18n';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';
import fullScreenShortcut, { fullScreenKeys } from '../../../../utils/fullScreenShortcut';
import { fullScreenFrame, mainGameState, rivalFrameForSwitch, rivalGameState } from './walkthroughDemoState';

interface walkthroughStepFullScreenProps {
	onNext: () => void;
	onBack: () => void;
}

const switchAtMs = 1600;

// Quirk: Bootstrap declares the size on each kbd, so a parent cannot hand it down.
const keyStyle = { '--as-kbd-font-size': 'var(--as-font-size-md)' } as CSSProperties;

const walkthroughStepFullScreen = ({ onNext, onBack }: walkthroughStepFullScreenProps) => {
	const [active, setActive] = useState(0);
	const feeds = useMemo(() => [mainGameState(fullScreenFrame).game, rivalGameState(rivalFrameForSwitch).game], []);

	useEffect(() => {
		const timer = setTimeout(() => setActive(1), switchAtMs);
		return () => clearTimeout(timer);
	}, []);

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={8} total={9} className='pt-5 pb-3' />

			<div className='fw-bold fs-lg text-center mb-1 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepFullScreen.title')}</div>
			<div className='fg-secondary small text-center mb-5 lh-md'>
				{i18n.t('stepFullScreen.subtitle')}
			</div>

			<div className='walkthrough-window mb-3' aria-hidden='true'>
				{feeds.map((game, index) => (
					<div
						key={game.id}
						className={`walkthrough-window-feed${index === active ? ' is-active' : ''}`}
						style={{ '--away-tint': game.awayTeam.color, '--home-tint': game.homeTeam.color } as CSSProperties}
					>
						<div className='walkthrough-window-team'>
							<Crest logo={teamLogoOnColor(game.awayTeam.logo ?? '')} abbreviation={game.awayTeam.abbreviation} className='team-crest-32' teamColor={game.awayTeam.color} />
							<span className='fw-bold'>{game.awayTeam.abbreviation}</span>
						</div>
						<span className='walkthrough-window-score fw-bold'>{game.awayTeam.score} – {game.homeTeam.score}</span>
						<div className='walkthrough-window-team'>
							<Crest logo={teamLogoOnColor(game.homeTeam.logo ?? '')} abbreviation={game.homeTeam.abbreviation} className='team-crest-32' teamColor={game.homeTeam.color} />
							<span className='fw-bold'>{game.homeTeam.abbreviation}</span>
						</div>
					</div>
				))}
			</div>

			<div className='d-flex justify-content-center gap-1 mb-5' aria-hidden='true'>
				{fullScreenKeys().map(key => <kbd key={key} style={keyStyle}>{key}</kbd>)}
			</div>

			<p className='fg-secondary small lh-md'>
				{i18n.t('stepFullScreen.body', { shortcut: fullScreenShortcut() })}
			</p>

			<div className='d-flex gap-3 mt-auto'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepFullScreen.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
					{i18n.t('stepFullScreen.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepFullScreen;
