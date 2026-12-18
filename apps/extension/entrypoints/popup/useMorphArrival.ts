import { useState } from 'react';
import type { popupView } from './popupHelpers';

const morphViews: ReadonlySet<popupView> = new Set(['main', 'detail']);

const useMorphArrival = (view: popupView): boolean => {
	const [shown, setShown] = useState(view);
	const [arrivedByMorph, setArrivedByMorph] = useState(false);
	if (view !== shown) {
		setShown(view);
		setArrivedByMorph(morphViews.has(shown) && morphViews.has(view));
	}
	return arrivedByMorph;
};

export default useMorphArrival;
