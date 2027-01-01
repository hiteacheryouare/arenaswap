import { useEffect, useState } from 'react';
import { followPermissions } from '../../utils/followPermissions';

export default () => {
	const [allowed, setAllowed] = useState<boolean | null>(null);

	useEffect(() => {
		void browser.permissions.contains(followPermissions).then(setAllowed, () => setAllowed(false));
	}, []);

	return {
		allowed,
		// Quirk: Has to be called before anything is awaited in a click, or the browser refuses to show the prompt.
		askToFollow: () => {
			void browser.permissions.request(followPermissions).then(setAllowed, () => setAllowed(false));
		},
	};
};
