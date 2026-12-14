import { i18n } from '#i18n';
import { copyrightHolder, copyrightYear } from '@arenaswap/core/constants';
import useDocumentTheme from '@arenaswap/ui/src/components/useDocumentTheme';
import { browser } from 'wxt/browser';
import { githubUrl, latticeUrl, websitePage } from '../../../../utils/aboutLinks';
import { fullLogoSrc } from '../../../../utils/theme';
import { rainSportsConfetti } from '../../sportsConfetti';
import type { setupViewProps } from '../setupView';

interface settingsAboutPageProps extends Pick<setupViewProps, 'onLeaveReview'> {
}

interface aboutLink {
	id: string;
	icon: string;
	label: string;
	href: string;
}

const rosetteAngles = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5];

const LatticeRosette = () => (
	<svg className='about-lattice-mark' viewBox='92 92 516 516' aria-hidden='true'>
		<g fill='none' stroke='currentColor' strokeWidth='10'>
			{rosetteAngles.map(angle => (
				<ellipse key={angle} cx='350' cy='350' rx='250' ry='95' transform={`rotate(${angle} 350 350)`} />
			))}
		</g>
	</svg>
);

const LinkRow = ({ id, icon, label, href }: aboutLink) => (
	<a id={`aboutLink-${id}`} className='settings-index-row' href={href} target='_blank' rel='noopener noreferrer'>
		<i className={`bi bi-${icon} settings-index-icon`} aria-hidden='true' />
		<span className='settings-index-text settings-index-name'>{label}</span>
		<i className='bi bi-box-arrow-up-right settings-index-caret' aria-hidden='true' />
	</a>
);

const settingsAboutPage = ({ onLeaveReview }: settingsAboutPageProps) => {
	const theme = useDocumentTheme();
	const uiLanguage = browser.i18n.getUILanguage();
	const { version } = browser.runtime.getManifest();

	const siteLinks: aboutLink[] = [
		{ id: 'website', icon: 'globe2', label: i18n.t('about.website'), href: websitePage(uiLanguage) },
		{ id: 'releaseNotes', icon: 'journal-text', label: i18n.t('about.releaseNotes'), href: websitePage(uiLanguage, 'releases/') },
	];
	const legalLinks: aboutLink[] = [
		{ id: 'github', icon: 'github', label: 'GitHub', href: githubUrl },
		{ id: 'privacy', icon: 'shield-lock', label: i18n.t('about.privacy'), href: websitePage(uiLanguage, 'legal/privacy/') },
		{ id: 'licenses', icon: 'file-earmark-text', label: i18n.t('about.licenses'), href: websitePage(uiLanguage, 'legal/licenses/') },
		{ id: 'credits', icon: 'people', label: i18n.t('about.credits'), href: websitePage(uiLanguage, 'legal/credits/') },
	];

	return (
		<div className='about-page'>
			<div className='about-masthead'>
				<img src={fullLogoSrc(theme)} alt='ArenaSwap' className='about-logo' />
				<span className='about-version'>{i18n.t('about.version', [version])}</span>
			</div>

			<div className='settings-index'>
				{siteLinks.map(link => <LinkRow key={link.id} {...link} />)}
				<button type='button' id='aboutLink-rate' className='settings-index-row' onClick={onLeaveReview}>
					<i className='bi bi-star settings-index-icon' aria-hidden='true' />
					<span className='settings-index-text settings-index-name'>{i18n.t('about.rate')}</span>
					<i className='bi bi-box-arrow-up-right settings-index-caret' aria-hidden='true' />
				</button>
				{legalLinks.map(link => <LinkRow key={link.id} {...link} />)}
			</div>

			<div className='about-fine-print'>
				<a className='about-lattice' href={latticeUrl} target='_blank' rel='noopener noreferrer'>
					<LatticeRosette />
					<span className='about-lattice-word'>Lattice <span className='about-lattice-amp'>&amp;</span> Company</span>
				</a>
				<p className='about-copyright'>© {copyrightYear} {copyrightHolder}</p>
				<p>{i18n.t('about.disclaimer')}</p>
				<p className='about-credit'>
					{i18n.t('footer.builtWith')}
					<button
						type='button'
						className='about-heart'
						aria-label={i18n.t('about.confetti')}
						onClick={() => void rainSportsConfetti()}
					>
						❤️
					</button>
					{i18n.t('footer.credit')}
				</p>
			</div>
		</div>
	);
};

export default settingsAboutPage;
