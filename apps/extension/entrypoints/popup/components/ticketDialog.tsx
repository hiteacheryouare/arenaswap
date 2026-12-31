import Dialog from 'bootstrap/js/dist/dialog.js';
import { useEffect, useId, useRef } from 'react';
import { i18n } from '#i18n';

interface ticketDialogProps {
	url: string | null;
	onClose: () => void;
}

export const ticketSiteName = (url: string) => new URL(url).hostname.replace(/^www\./, '');

const ticketDialog = ({ url, onClose }: ticketDialogProps) => {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const onCloseRef = useRef(onClose);
	// Quirk: Bootstrap ignores a hide while the dialog is still opening, so a quick Cancel waits for it.
	const openingRef = useRef<Promise<void>>(Promise.resolve());
	onCloseRef.current = onClose;

	useEffect(() => {
		const element = dialogRef.current;
		if (!element) return;
		const dialog = Dialog.getOrCreateInstance(element);
		const hidden = () => onCloseRef.current();
		element.addEventListener('hidden.bs.dialog', hidden);
		return () => {
			element.removeEventListener('hidden.bs.dialog', hidden);
			dialog.dispose();
		};
	}, []);

	useEffect(() => {
		if (!url || !dialogRef.current) return;
		openingRef.current = Dialog.getOrCreateInstance(dialogRef.current).show();
	}, [url]);

	const close = () => {
		const element = dialogRef.current;
		if (element) void openingRef.current.then(() => Dialog.getOrCreateInstance(element).hide());
	};

	const site = url ? ticketSiteName(url) : '';

	return (
		<dialog ref={dialogRef} id='ticketDialog' className='dialog' aria-labelledby={titleId}>
			<div className='dialog-header'>
				<h2 id={titleId} className='dialog-title d-flex align-items-center gap-2'>
					<i className='bi bi-ticket-perforated' aria-hidden='true' />
					{i18n.t('detail.ticketsDialogTitle')}
				</h2>
			</div>
			<div className='dialog-body'>
				<p className='setting-explainer'>{i18n.t('detail.ticketsDialogSeller', { site })}</p>
				<p className='setting-explainer mb-0'>{i18n.t('detail.ticketsDialogNoEndorsement', { site })}</p>
			</div>
			<div className='dialog-footer flex-column flex-nowrap align-items-stretch'>
				{url && (
					<a id='ticketDialogContinue' className='btn btn-solid theme-primary' href={url} target='_blank' rel='noopener noreferrer' onClick={close}>
						<span className='min-w-0 text-truncate'>{i18n.t('detail.ticketsDialogContinue', { site })}</span>
						<i className='bi bi-box-arrow-up-right' aria-hidden='true' />
					</a>
				)}
				<button type='button' id='ticketDialogCancel' className='btn btn-link btn-sm fg-secondary' onClick={close}>{i18n.t('detail.ticketsDialogCancel')}</button>
			</div>
		</dialog>
	);
};

export default ticketDialog;
