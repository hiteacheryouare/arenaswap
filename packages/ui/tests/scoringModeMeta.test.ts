import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { builtInModes, scorerTunables, scoreGame } from 'powerscore';
import type { BuiltInModeId } from 'powerscore';
import type { SportType } from '@arenaswap/core/types';
import {
	boostIds,
	boostPresentation,
	boostSports,
	modePresentation,
	modeSignalIds,
	penaltyPresentation,
	signalPresentation,
} from '../src/components/scoringModeMeta';
import { signalColors } from '../src/components/signalColors';
import { colorDifference } from '@arenaswap/chromatic';

const modes = Object.keys(builtInModes) as BuiltInModeId[];
const colorOf = (id: string) => (id in boostPresentation ? boostPresentation[id as keyof typeof boostPresentation] : penaltyPresentation[id as keyof typeof penaltyPresentation]).color;
const paysIn = (id: string, sport: SportType) => !(id in boostSports) || boostSports[id as keyof typeof boostSports]!.includes(sport);

describe('scoringModeMeta keeps up with the engine', () => {
	test('lists every built-in mode with its signals in engine order, knows whether each pays the commercial-break penalty, and explains the blend for exactly the modes that blend', () => {
		expect(Object.keys(modeSignalIds).toSorted()).toEqual(modes.toSorted());
		for (const mode of modes) {
			expect(modeSignalIds[mode]).toEqual(builtInModes[mode].signals.map(signal => signal.id));
			expect(modePresentation[mode].usesBreakPenalty).toBe(builtInModes[mode].usesBreakPenalty);
			expect('blendTooltipKey' in modePresentation[mode]).toBe(builtInModes[mode].classicBlend !== undefined);
		}
	});

	test('has an entry for every boost a mode can pay, and for the four every mode adds', () => {
		const engineBoosts = new Set([
			...modes.flatMap(mode => builtInModes[mode].boosts.map(boost => boost.id)),
			...Object.keys(scorerTunables.reasons.boosts ?? {}),
		]);
		const scored = scoreGame(
			{ id: 'g', league: 'nba', sportType: 'basketball', homeTeam: { score: 1 }, awayTeam: { score: 0 }, period: 2, clockSeconds: 300, status: 'in' },
			{},
			{ favoriteTeamCount: 1, favoriteBoostPoints: 5, gameBoost: 3, postseasonBoostPoints: 4, rivalry: { id: 'ironBowl' }, rivalryBoostPoints: 8 },
		);
		for (const boost of scored.boosts) engineBoosts.add(boost.id);
		expect([...engineBoosts].toSorted()).toEqual([...boostIds].toSorted());
	});
});

describe('scoringModeMeta colours', () => {
	test('keeps Classic on its own five colours and draws every mode in the five signal tones, one tone per signal', () => {
		for (const id of modeSignalIds.classic) expect(signalPresentation[id].color).toBe(signalColors[id]);
		const palette = new Set(Object.values(signalColors));
		for (const mode of modes) {
			const colors = modeSignalIds[mode].map(id => signalPresentation[id].color);
			for (const color of colors) expect(palette.has(color)).toBe(true);
			expect(new Set(colors).size).toBe(colors.length);
		}
	});

	const factors = [...Object.values(boostPresentation), ...Object.values(penaltyPresentation)];

	test('keeps any two factors that can share a card at least 11 apart in ΔE00', () => {
		const tooClose = modes.flatMap(mode => (['baseball', 'basketball', 'football', 'soccer', 'hockey'] as const).flatMap(sport => {
			const ids = ['favoriteBoost', 'rivalryBoost', 'gameBoost', 'postseasonBoost', ...builtInModes[mode].boosts.map(boost => boost.id), 'commercialBreak', 'volatility']
				.filter(id => paysIn(id, sport));
			return ids.flatMap((one, index) => ids.slice(index + 1)
				.filter(two => colorDifference(colorOf(one), colorOf(two)) < 11)
				.map(two => `${mode} ${sport}: ${one} / ${two}`));
		}));
		expect(tooClose).toEqual([]);
	});

	// Quirk: Bootstrap Icons draws a name it doesn't have as nothing, so a typo is a blank space beside the row.
	test('names only icons the extension\'s copy of Bootstrap Icons has', () => {
		const glyphsPath = require.resolve('bootstrap-icons/font/bootstrap-icons.json', { paths: [join(__dirname, '../../../apps/extension')] });
		const glyphs = JSON.parse(readFileSync(glyphsPath, 'utf8')) as Record<string, number>;
		const missing = [...factors.map(entry => entry.icon), 'layers-half'].filter(icon => !(icon in glyphs));
		expect(missing).toEqual([]);
	});
});
