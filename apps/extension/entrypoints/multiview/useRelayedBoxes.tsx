import type { ExtensionMessage, MultiviewBox } from '@arenaswap/core/types';
import { useEffect, useMemo, useRef } from 'react';
import { browser } from 'wxt/browser';
import type { boxFeeds } from './boxFeeds';
import useBoxRelays from './useBoxRelays';
import usePageShown from './usePageShown';

const RelayVideo = ({ stream, audible, title }: { stream: MediaStream | null; audible: boolean; title: string }) => {
	const ref = useRef<HTMLVideoElement>(null);
	useEffect(() => {
		if (ref.current) ref.current.muted = !audible;
	}, [audible]);
	useEffect(() => {
		const video = ref.current;
		if (!video || video.srcObject === stream) return;
		video.srcObject = stream;
		if (stream) video.play().catch(() => {});
	}, [stream]);
	return <video ref={ref} className='multiview-stream min-w-0 min-h-0 h-100 object-fit-contain' autoPlay playsInline muted title={title} />;
};

export default (_tabId: number | null, boxes: readonly MultiviewBox[], featuredId: string | null): boxFeeds => {
	const { readyIds, onAirIds, streams, tile } = useBoxRelays(boxes, usePageShown());
	const startedIds = useMemo(() => new Set(boxes.map(box => box.gameId)), [boxes]);

	useEffect(() => {
		if (tile) browser.runtime.sendMessage({ type: 'MULTIVIEW_TILE' } satisfies ExtensionMessage).catch(() => {});
	}, [tile]);
	return {
		readyIds,
		onAirIds,
		startedIds,
		pictureOf: (box, title) => <RelayVideo stream={streams.get(box.gameId) ?? null} audible={box.gameId === featuredId} title={title} />,
	};
};
