import { useId, useState } from 'react';
import { i18n } from '#i18n';
import { leagueConfigMap } from '@arenaswap/core/constants';
import type { DvrMoment, Game } from '@arenaswap/core/types';
import { formatClock } from '@arenaswap/ui/src/components/gameFormat';
import { describePeriod, periodChoices, playsInnings, readClock } from '../../../utils/dvrMoment';
import SelectDropdown from './selectDropdown';

interface dvrClockFormProps {
	game: Game;
	initial: DvrMoment;
	submitLabel: string;
	submitIcon?: string;
	busy?: boolean;
	onSubmit: (moment: DvrMoment) => void;
}

const periodLabels = {
	quarters: 'dvr.quarterOnScreen',
	halves: 'dvr.halfOnScreen',
	periods: 'dvr.periodOnScreen',
	innings: 'dvr.inningOnScreen',
} as const;

const keyOf = ({ period, topOfInning }: DvrMoment): string => `${period}${topOfInning === false ? '-bottom' : ''}`;

const clockOf = ({ clockSeconds }: DvrMoment): string => (clockSeconds === undefined ? '' : formatClock(clockSeconds));

const dvrClockForm = ({ game, initial, submitLabel, submitIcon, busy = false, onSubmit }: dvrClockFormProps) => {
	const fieldId = useId();
	const [chosen, setChosen] = useState(keyOf(initial));
	const [clock, setClock] = useState(clockOf(initial));
	const [isInvalid, setIsInvalid] = useState(false);
	const choices = periodChoices(game, initial.period);
	const hasClock = !playsInnings(game);

	const choosePeriod = (key: string) => {
		setChosen(key);
		const choice = choices.find(each => keyOf(each) === key);
		if (choice && hasClock) setClock(clockOf(choice));
		setIsInvalid(false);
	};

	const submit = () => {
		const choice = choices.find(each => keyOf(each) === chosen);
		const clockSeconds = hasClock ? readClock(clock, game) : undefined;
		setIsInvalid(clockSeconds === null);
		if (!choice || clockSeconds === null) return;
		onSubmit(clockSeconds === undefined ? choice : { period: choice.period, clockSeconds });
	};

	return (
		<form className='gd-clock-form' noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
			<div className='gd-setup-row'>
				<span className='gd-setup-explainer' id={`${fieldId}-period`}>{i18n.t(periodLabels[leagueConfigMap[game.league].periodFormat])}</span>
				<div className='game-card-tab-assign gd-clock-field'>
					<SelectDropdown
						value={chosen}
						labelId={`${fieldId}-period`}
						onChange={choosePeriod}
						options={choices.map(choice => ({ value: keyOf(choice), label: describePeriod(game, choice, i18n.t) }))}
					/>
				</div>
			</div>
			{hasClock && (
				<div className='gd-setup-row'>
					<label className='gd-setup-explainer' htmlFor={`${fieldId}-clock`}>{i18n.t('dvr.clockOnScreen')}</label>
					<input
						id={`${fieldId}-clock`}
						className='form-control gd-clock-field'
						value={clock}
						autoComplete='off'
						aria-invalid={isInvalid}
						aria-describedby={isInvalid ? `${fieldId}-error` : undefined}
						onFocus={event => event.target.select()}
						onChange={event => { setClock(event.target.value); setIsInvalid(false); }}
					/>
				</div>
			)}
			{isInvalid && <div className='gd-setup-row gd-setup-problem' id={`${fieldId}-error`} role='alert'>{i18n.t('dvr.clockInvalid')}</div>}
			<button type='submit' className='btn btn-solid theme-primary gd-clock-submit' disabled={busy}>
				{submitIcon && !busy && <i className={`bi bi-${submitIcon}`} aria-hidden='true' />} {busy ? i18n.t('dvr.preparing') : submitLabel}
			</button>
		</form>
	);
};

export default dvrClockForm;
