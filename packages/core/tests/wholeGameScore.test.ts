import { wholeGamePowerScore, type PowerScoreSample } from '../src/wholeGameScore';

const tipOff = Date.parse('2026-11-28T19:00:00Z');

interface Stretch {
	minutes: number;
	total: number;
	everySeconds?: number;
}

const playThrough = (stretches: Stretch[]): PowerScoreSample[] => {
	const samples: PowerScoreSample[] = [];
	let timestamp = tipOff;
	for (const { minutes, total, everySeconds = 120 } of stretches) {
		const end = timestamp + minutes * 60_000;
		for (; timestamp < end; timestamp += everySeconds * 1000) samples.push({ timestamp, total });
		timestamp = end;
	}
	return [...samples, { timestamp, total: stretches.at(-1)!.total }];
};

const withoutMinutes = (samples: PowerScoreSample[], from: number, to: number): PowerScoreSample[] => (
	samples.filter(({ timestamp }) => timestamp <= tipOff + from * 60_000 || timestamp >= tipOff + to * 60_000)
);

const rate = (stretches: Stretch[]): number => wholeGamePowerScore(playThrough(stretches))!;

describe('whole-game PowerScore', () => {
	it('rates a game that never changed at the score it held', () => {
		expect(rate([{ minutes: 140, total: 42 }])).toBe(42);
	});

	it('forgives a slow start before a great finish', () => {
		expect(rate([{ minutes: 125, total: 20 }, { minutes: 15, total: 95, everySeconds: 15 }])).toBeGreaterThanOrEqual(85);
	});

	it('keeps one wild minute from rescuing a dull game', () => {
		expect(rate([{ minutes: 70, total: 15 }, { minutes: 1, total: 100, everySeconds: 15 }, { minutes: 69, total: 15 }])).toBeLessThan(30);
	});

	it('rates a great finish above the same stretch at the start', () => {
		const early = rate([{ minutes: 8, total: 95 }, { minutes: 132, total: 25 }]);
		const late = rate([{ minutes: 132, total: 25 }, { minutes: 8, total: 95 }]);
		expect(late - early).toBeGreaterThan(20);
	});

	it('gives the same rating however often the finish was polled', () => {
		const finish = (everySeconds: number) => rate([{ minutes: 130, total: 30 }, { minutes: 10, total: 90, everySeconds }]);
		expect(finish(15)).toBe(finish(120));
	});

	it('stops a score from standing in for hours nobody saw', () => {
		const watched = playThrough([{ minutes: 60, total: 20 }, { minutes: 2, total: 100 }, { minutes: 78, total: 20 }]);
		const closedAfterTheSpike = withoutMinutes(watched, 60, 100);
		expect(wholeGamePowerScore(closedAfterTheSpike)).toBeLessThan(45);
	});

	it('treats boosted totals above 100 as 100', () => {
		expect(rate([{ minutes: 140, total: 118 }])).toBe(100);
		const spike = (total: number) => rate([{ minutes: 130, total: 20 }, { minutes: 4, total }, { minutes: 6, total: 20 }]);
		expect(spike(130)).toBe(spike(100));
	});

	it('does not depend on the order samples were stored in', () => {
		const samples = playThrough([{ minutes: 120, total: 30 }, { minutes: 20, total: 88, everySeconds: 15 }]);
		expect(wholeGamePowerScore(samples.toReversed())).toBe(wholeGamePowerScore(samples));
	});
});

describe('games too thinly watched to rate', () => {
	it('has nothing to say without a stretch of play', () => {
		expect(wholeGamePowerScore([])).toBeNull();
		expect(wholeGamePowerScore([{ timestamp: tipOff, total: 90 }])).toBeNull();
		expect(wholeGamePowerScore([{ timestamp: tipOff, total: 90 }, { timestamp: tipOff, total: 90 }])).toBeNull();
	});

	it('needs an hour of the game', () => {
		expect(wholeGamePowerScore(playThrough([{ minutes: 58, total: 60 }]))).toBeNull();
		expect(wholeGamePowerScore(playThrough([{ minutes: 60, total: 60 }]))).toBe(60);
	});

	it('still rates a game with an unpolled halftime', () => {
		const samples = withoutMinutes(playThrough([{ minutes: 110, total: 55 }]), 48, 66);
		expect(wholeGamePowerScore(samples)).toBe(55);
	});

	it('gives up when more than half the game is missing', () => {
		const samples = withoutMinutes(playThrough([{ minutes: 200, total: 55 }]), 40, 150);
		expect(wholeGamePowerScore(samples)).toBeNull();
	});
});
