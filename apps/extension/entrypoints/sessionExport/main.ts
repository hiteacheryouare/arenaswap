import { logError } from '@arenaswap/core';
import { buildSessionFile, sessionFileName } from '../../utils/sessionExport';

const status = document.getElementById('status')!;

try {
	const name = sessionFileName(new Date());
	const anchor = document.createElement('a');
	anchor.href = URL.createObjectURL(await buildSessionFile());
	anchor.download = name;
	anchor.click();
	status.textContent = `Saved as ${name}. You can close this tab.`;
} catch (err) {
	logError('Failed to export the session.', err);
	status.textContent = "Couldn't export this session. Reload this tab to try again.";
}
