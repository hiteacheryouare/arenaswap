import { useCallback, useEffect, useRef } from 'react';
import type { Game } from '@arenaswap/core/types';
import type { confettiInstance, confettiOptions } from 'canvas-confetti';
import { buildLiveGameSnapshots, findFavoriteTeamScoreConfettiBursts } from './scoreConfettiHelpers';
import { launchFromTeam } from './confettiLaunch';
import type { confettiStage } from './confettiLaunch';

interface useFavoriteScoreConfettiProps {
	games: Game[];
	favoriteTeamIds: Set<string>;
	stage: confettiStage;
	onMainView?: boolean;
}

const useFavoriteScoreConfetti = ({ games, favoriteTeamIds, stage, onMainView = true }: useFavoriteScoreConfettiProps) => {
	const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
	const confettiInstanceRef = useRef<confettiInstance | null>(null);
	const confettiLoadPromiseRef = useRef<Promise<confettiInstance> | null>(null);
	const snapshotSeededRef = useRef(false);
	const previousLiveSnapshotsRef = useRef(buildLiveGameSnapshots([]));
	const pendingFrameRef = useRef<number | null>(null);

	const ensureConfettiInstance = useCallback(async (): Promise<confettiInstance> => {
		if (confettiInstanceRef.current) return confettiInstanceRef.current;
		if (!confettiLoadPromiseRef.current) {
			confettiLoadPromiseRef.current = import('canvas-confetti').then(module => {
				const canvas = confettiCanvasRef.current;
				if (!canvas) throw new Error('ArenaSwap: Confetti canvas is not mounted.');
				const createdConfetti = module.default.create(canvas, { resize: true });
				confettiInstanceRef.current = createdConfetti;
				return createdConfetti;
			});
		}
		return confettiLoadPromiseRef.current;
	}, []);

	const launchBurst = useCallback((nextOptions: confettiOptions) => {
		if (!confettiCanvasRef.current) return;
		void ensureConfettiInstance()
			.then(confetti => confetti(nextOptions))
			.catch(() => {
				confettiLoadPromiseRef.current = null;
			});
	}, [ensureConfettiInstance]);

	useEffect(() => {
		const nextLiveSnapshots = buildLiveGameSnapshots(games);
		if (!snapshotSeededRef.current) {
			previousLiveSnapshotsRef.current = nextLiveSnapshots;
			snapshotSeededRef.current = true;
			return;
		}

		const bursts = findFavoriteTeamScoreConfettiBursts(
			previousLiveSnapshotsRef.current,
			nextLiveSnapshots,
			favoriteTeamIds,
		);
		previousLiveSnapshotsRef.current = nextLiveSnapshots;
		if (!onMainView || document.hidden || bursts.length === 0) return;

		// Quirk: a window can stop painting without reporting itself hidden, so bursts wait for a frame and a newer score replaces any still waiting.
		if (pendingFrameRef.current !== null) cancelAnimationFrame(pendingFrameRef.current);
		pendingFrameRef.current = requestAnimationFrame(() => {
			pendingFrameRef.current = null;
			const canvas = confettiCanvasRef.current;
			const visible = stage.visibleArea();
			if (!canvas || !visible) return;
			const canvasBox = canvas.getBoundingClientRect();
			for (const burst of bursts) {
				const team = stage.locateTeam(burst.gameId, burst.side);
				if (!team) continue;
				launchBurst({
					...launchFromTeam(team, visible, canvasBox),
					particleCount: burst.particleCount,
					spread: burst.spread,
					colors: burst.colors,
					startVelocity: 40,
					scalar: 1,
					disableForReducedMotion: true,
				});
			}
		});
	}, [games, favoriteTeamIds, stage, onMainView, launchBurst]);

	const clearConfetti = useCallback(() => {
		if (pendingFrameRef.current !== null) cancelAnimationFrame(pendingFrameRef.current);
		pendingFrameRef.current = null;
		confettiInstanceRef.current?.reset();
	}, []);

	useEffect(() => {
		if (!onMainView) clearConfetti();
	}, [onMainView, clearConfetti]);

	useEffect(() => {
		const clearWhenHidden = () => {
			if (document.hidden) clearConfetti();
		};
		document.addEventListener('visibilitychange', clearWhenHidden);
		return () => document.removeEventListener('visibilitychange', clearWhenHidden);
	}, [clearConfetti]);

	useEffect(() => {
		return () => {
			if (pendingFrameRef.current !== null) cancelAnimationFrame(pendingFrameRef.current);
			if (!confettiInstanceRef.current) return;
			confettiInstanceRef.current.reset();
			confettiInstanceRef.current = null;
			confettiLoadPromiseRef.current = null;
		};
	}, []);

	return confettiCanvasRef;
};

export default useFavoriteScoreConfetti;
