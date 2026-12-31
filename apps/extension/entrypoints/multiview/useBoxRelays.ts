import type { MultiviewBox } from '@arenaswap/core/types';
import { useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { measureFrameVideo, pickRelayFrame, relayPortName, relayScriptPath } from '../../utils/multiviewRelayProtocol';
import { createRelayLinks } from './relayLinks';
import type { relayFeeds } from './relayLinks';

const noFeeds: relayFeeds = { readyIds: new Set(), onAirIds: new Set(), streams: new Map(), protectedIds: new Set(), tile: false };

const relayTabIds = (boxes: readonly MultiviewBox[]) => new Map(boxes.flatMap(box => (
	box.relayTabId === undefined ? [] : [[box.gameId, box.relayTabId] as const]
)));

export default (boxes: readonly MultiviewBox[], shown: boolean): relayFeeds => {
	const [feeds, setFeeds] = useState(noFeeds);
	const links = useRef<ReturnType<typeof createRelayLinks> | null>(null);

	useEffect(() => {
		const created = createRelayLinks({
			inject: async tabId => {
				await browser.scripting.executeScript({ target: { tabId, allFrames: true }, files: [relayScriptPath] });
				return pickRelayFrame(await browser.scripting.executeScript({ target: { tabId, allFrames: true }, func: measureFrameVideo }));
			},
			connect: (tabId, frameId) => browser.tabs.connect(tabId, { name: relayPortName, frameId }),
			createPeer: () => new RTCPeerConnection(),
			publish: setFeeds,
		});
		links.current = created;
		return () => {
			created.stop();
			links.current = null;
		};
	}, []);

	useEffect(() => {
		links.current?.sync(relayTabIds(boxes));
	}, [boxes]);

	useEffect(() => {
		if (shown) links.current?.show();
	}, [shown]);

	return feeds;
};
