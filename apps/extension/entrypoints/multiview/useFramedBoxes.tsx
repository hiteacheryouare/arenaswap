import type { MultiviewBox } from '@arenaswap/core/types';
import { useEffect, useState } from 'react';
import type { boxFeeds } from './boxFeeds';
import useBoxFrames from './useBoxFrames';
import useBoxQueue from './useBoxQueue';
import usePageShown from './usePageShown';

const frameAllow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';

const BoxFrame = ({ box, title, stray }: { box: MultiviewBox; title: string; stray: boolean }) => {
	const [reloaded, setReloaded] = useState(false);
	if (stray && !reloaded) setReloaded(true);
	return (
		// oxlint-disable-next-line react/iframe-missing-sandbox
		<iframe
			key={reloaded ? 'reloaded' : 'first'}
			className='multiview-stream'
			name={box.gameId}
			src={box.url}
			allow={frameAllow}
			allowFullScreen
			title={title}
		/>
	);
};

export default (tabId: number | null, boxes: readonly MultiviewBox[], featuredId: string | null): boxFeeds => {
	const { readyIds, onAirIds, hrefs, setAudible } = useBoxFrames(tabId, boxes, usePageShown());
	const startedIds = useBoxQueue(boxes, readyIds);
	useEffect(() => setAudible(featuredId), [featuredId, setAudible]);
	const isStray = (gameId: string) => {
		const href = hrefs.get(gameId);
		return boxes.some(other => other.gameId !== gameId && other.url === href);
	};
	return {
		readyIds,
		onAirIds,
		startedIds,
		pictureOf: (box, title) => startedIds.has(box.gameId) && <BoxFrame box={box} title={title} stray={isStray(box.gameId)} />,
	};
};
