import type { ReactNode } from 'react';

const base = import.meta.env.BASE_URL;

export interface BrowserChromeTab {
	key: string;
	title: string;
	favicon: ReactNode;
	active: boolean;
}

const BrowserChrome = ({ tabs, host }: { tabs: BrowserChromeTab[]; host: string }) => (
	<>
		<div className='browser-titlebar'>
			<span className='browser-lights' aria-hidden='true'><i /><i /><i /></span>
			<div className='browser-tabs'>
				{tabs.map(tab => (
					<span
						key={tab.key}
						className={`browser-tab${tab.active ? ' is-active' : ''}`}
						aria-current={tab.active ? 'true' : undefined}
					>
						{tab.favicon}
						<span className='browser-tab-title'>{tab.title}</span>
						<span className='browser-tab-close' aria-hidden='true'><i className='bi bi-x-lg' /></span>
						<span className='browser-tab-flare' aria-hidden='true' />
					</span>
				))}
				<span className='browser-newtab' aria-hidden='true'><i className='bi bi-plus-lg' /></span>
			</div>
		</div>

		<div className='browser-toolbar'>
			<span className='browser-nav' aria-hidden='true'>
				<i className='bi bi-arrow-left' />
				<i className='bi bi-arrow-right' />
				<i className='bi bi-arrow-clockwise' />
			</span>
			<span className='browser-omnibox'>
				<i className='bi bi-sliders2 browser-omnibox-info' aria-hidden='true' />
				<span className='browser-omnibox-url'>
					{host}<span className='browser-omnibox-path'>/watch/live</span>
				</span>
				<i className='bi bi-star browser-omnibox-star' aria-hidden='true' />
			</span>
			<span className='browser-toolbar-end' aria-hidden='true'>
				<i className='bi bi-puzzle' />
				<span className='browser-extension'>
					<img src={`${base}images/icon_white_on_transparent.svg`} alt='' />
				</span>
				<span className='browser-avatar' />
				<i className='bi bi-three-dots-vertical' />
			</span>
		</div>
	</>
);

export default BrowserChrome;
