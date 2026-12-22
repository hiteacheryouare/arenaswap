import { useState } from 'react';
import { createEmptyRivalries } from '@arenaswap/core';
import type { LeagueId } from '@arenaswap/core/types';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import FavoriteTeamsPage from '../../../entrypoints/popup/components/favoriteTeamsPage';
import type { teamList } from '../../../entrypoints/popup/components/teamPickerRow';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import es from '../../../locales/es.json';
import fil from '../../../locales/fil.json';
import fr from '../../../locales/fr.json';
import itLocale from '../../../locales/it.json';
import ja from '../../../locales/ja.json';
import ko from '../../../locales/ko.json';
import ptBR from '../../../locales/pt_BR.json';
import ptPT from '../../../locales/pt_PT.json';
import zhCN from '../../../locales/zh_CN.json';
import zhTW from '../../../locales/zh_TW.json';

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };

const longestLeague = "Olympic Women's Ice Hockey";

const teamsByLeague: Record<string, [string, string][]> = {
	nba: [['20', 'Philadelphia 76ers'], ['4', 'Chicago Bulls']],
	nhl: [['15', 'Philadelphia Flyers']],
};

const teamsPayload = (entries: [string, string][]) => ({
	sports: [{
		leagues: [{
			teams: entries.map(([id, displayName]) => ({
				team: { id, displayName, abbreviation: displayName.slice(0, 3).toUpperCase() },
			})),
		}],
	}],
});

const stubTeamsFetch = (fails = false) => {
	cy.window().then(win => {
		cy.stub(win, 'fetch').callsFake((input: unknown) => {
			if (fails) return Promise.reject(new Error('offline'));

			const url = String(input);
			const leagueId = Object.keys(teamsByLeague).find(id => url.includes(`/${id}/`)) ?? 'nba';
			return Promise.resolve({
				ok: true,
				json: () => Promise.resolve(teamsPayload(teamsByLeague[leagueId]!)),
			} as unknown as Response);
		}).as('teamsFetch');
	});
};

interface harnessProps {
	enabledLeagues?: LeagueId[];
	initialFavorites?: string[];
	initialRivals?: string[];
	onToggle?: (leagueId: LeagueId, teamId: string) => void;
	onToggleRival?: (leagueId: LeagueId, teamId: string) => void;
}

const flipped = (set: ReadonlySet<string>, key: string): Set<string> => {
	const next = new Set(set);
	if (next.has(key)) next.delete(key);
	else next.add(key);
	return next;
};

const without = (set: ReadonlySet<string>, key: string): Set<string> => new Set([...set].filter(each => each !== key));

const Harness = ({ enabledLeagues = ['nba'], initialFavorites = [], initialRivals = [], onToggle, onToggleRival }: harnessProps) => {
	const [list, setList] = useState<teamList>('favorites');
	const [favorites, setFavorites] = useState(() => new Set(initialFavorites));
	const [rivals, setRivals] = useState(() => new Set(initialRivals));

	return (
		<div className='popup-container'>
			<FavoriteTeamsPage
				enabledLeagues={enabledLeagues}
				favoriteTeamIds={favorites}
				rivalTeamIds={rivals}
				teamPacks={[]}
				list={list}
				onListChange={setList}
				onOpenCities={() => {}}
				onOpenCity={() => {}}
				rivalries={createEmptyRivalries()}
				onRivalriesChange={() => {}}
				onOpenRivalries={() => {}}
				onOpenRivalry={() => {}}
				onToggleFavoriteTeam={(leagueId, teamId) => {
					onToggle?.(leagueId, teamId);
					const key = createFavoriteTeamKey(leagueId, teamId);
					setFavorites(previous => flipped(previous, key));
					setRivals(previous => without(previous, key));
				}}
				onToggleRivalTeam={(leagueId, teamId) => {
					onToggleRival?.(leagueId, teamId);
					const key = createFavoriteTeamKey(leagueId, teamId);
					setRivals(previous => flipped(previous, key));
					setFavorites(previous => without(previous, key));
				}}
			/>
		</div>
	);
};

const mountPage = (props: harnessProps = {}) => {
	stubTeamsFetch();
	cy.mount(<Harness {...props} />);
	cy.get('@teamsFetch').should('have.been.called');
};

describe('favoriteTeamsPage', () => {
	it('lists teams by league and reports the league and team of a newly starred one', () => {
		mountPage({ onToggle: cy.spy().as('onToggle') });

		cy.contains('Philadelphia 76ers').should('exist');
		cy.contains('Chicago Bulls').should('exist');
		cy.get('.popup-section-label').should('have.length', 1).and('have.text', 'NBA');

		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').click();

		cy.get('@onToggle').should('have.been.calledOnceWith', 'nba', '20');
	});

	it('pins favorites, hides the pin while searching, shows a starred team once, brings the pin back, drops it when unstarred', () => {
		mountPage({ initialFavorites: ['nba:20'] });

		cy.get('.popup-section-label').first().should('have.text', 'Your Favorites');
		cy.contains('.popup-section-label', 'Your Favorites')
			.next()
			.should('contain', 'Philadelphia 76ers')
			.and('contain', 'NBA');

		cy.get('input[type=search]').type('bulls');
		cy.contains('Chicago Bulls').should('exist');
		cy.contains('.popup-section-label', 'Your Favorites').should('not.exist');

		cy.get('input[type=search]').clear().type('philadelphia');
		cy.contains('Philadelphia 76ers').should('have.length', 1);
		cy.get('[aria-label="Remove Philadelphia 76ers from favorites"]').should('have.length', 1);

		cy.get('input[type=search]').clear().type('nothing here');
		cy.contains('No teams match "nothing here"').should('exist');

		cy.get('input[type=search]').clear();
		cy.contains('.popup-section-label', 'Your Favorites').should('exist');

		cy.get('[aria-label="Remove Philadelphia 76ers from favorites"]').first().click();
		cy.contains('.popup-section-label', 'Your Favorites').should('not.exist');
		cy.contains('Philadelphia 76ers').should('exist');
	});

	it('keeps a favorite whose league is switched off reachable, and says it is not tracked', () => {
		mountPage({ enabledLeagues: ['nba'], initialFavorites: ['nhl:15'] });

		cy.contains('Philadelphia Flyers').should('exist');
		cy.contains('NHL · not tracked').should('exist');
		cy.get('.popup-section-label').should('not.contain', 'NHL');
	});

	it('fits every locale\'s pinned-section strings in a 320px popup', () => {
		cy.viewport(320, 560);
		mountPage({ enabledLeagues: ['nba'], initialFavorites: ['nhl:15'] });

		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('.popup-section-label').first().should(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.teamPicker.yourFavorites;
				expect(el.getBoundingClientRect().height, `heading stays one line in ${name}`).to.be.at.most(30);
			});
			cy.get('.setting-explainer').first().then(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.teamPicker.leagueNotTracked.replace('{league}', longestLeague);
			});
			cy.get('.overflow-auto').should(([el]: JQuery<HTMLElement>) => {
				expect(el.scrollWidth, `list does not scroll sideways in ${name}`).to.be.at.most(el.clientWidth + 1);
			});
		});
	});

	it('opens on Favorites, picks rivals, and moves a team between the two lists', () => {
		mountPage({ initialFavorites: ['nba:20'], onToggleRival: cy.spy().as('onToggleRival') });

		cy.get('[role=tab][aria-selected=true]').should('have.text', 'Favorites');
		cy.contains('[role=tab]', 'Rivals').should('have.attr', 'aria-selected', 'false');
		cy.contains('In Blowouts').should('not.exist');

		cy.contains('[role=tab]', 'Rivals').click();
		cy.contains('In Blowouts, ArenaSwap goes straight to a rival getting blown out.').should('exist');
		cy.get('[aria-label="Add Chicago Bulls to rivals"]').click();

		cy.get('@onToggleRival').should('have.been.calledOnceWith', 'nba', '4');
		cy.contains('.popup-section-label', 'Your Rivals').parent().should('contain', 'Chicago Bulls');
		cy.get('[aria-label="Remove Chicago Bulls from rivals"] .team-pick-rival').first().should('have.attr', 'data-selected', 'true');

		cy.get('[aria-label="Add Philadelphia 76ers to rivals"] .bi').should('have.attr', 'data-other-list', 'true');
		cy.get('[aria-label="Add Philadelphia 76ers to rivals"]').click();
		cy.contains('.popup-section-label', 'Your Rivals').parent().should('contain', 'Philadelphia 76ers');

		cy.contains('[role=tab]', 'Favorites').click();
		cy.contains('.popup-section-label', 'Your Favorites').should('not.exist');
		cy.get('[aria-label="Add Philadelphia 76ers to favorites"] .bi').should('have.attr', 'data-other-list', 'true');
	});

	it('moves between the tabs with the arrow keys', () => {
		mountPage();

		cy.contains('[role=tab]', 'Favorites').focus().type('{rightArrow}');
		cy.focused().should('have.text', 'Rivals').and('have.attr', 'aria-selected', 'true');
		cy.focused().type('{leftArrow}');
		cy.focused().should('have.text', 'Favorites');
	});

	it('fits every locale\'s tab labels and Rivals explainer in a 320px popup', () => {
		cy.viewport(320, 560);
		mountPage();
		cy.contains('[role=tab]', 'Rivals').click();

		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('[role=tab]').then(tabs => {
				tabs[0]!.textContent = locale.teamPicker.favoritesTab;
				tabs[1]!.textContent = locale.teamPicker.rivalsTab;
			});
			cy.get('[role=tab]').each(([tab]: JQuery<HTMLElement>) => {
				expect(tab.getBoundingClientRect().height, `tab stays one line in ${name}`).to.be.at.most(30);
			});
			cy.get('[role=tabpanel] > .setting-explainer').then(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.teamPicker.rivalsExplainer;
			});
			cy.get('[role=tabpanel]').should(([el]: JQuery<HTMLElement>) => {
				expect(el.scrollWidth, `explainer does not push the page sideways in ${name}`).to.be.at.most(el.clientWidth + 1);
			});
		});
	});

	it('offers a retry but no way to skip, since settings has nowhere to skip to', () => {
		stubTeamsFetch(true);
		cy.mount(<Harness />);

		cy.contains("Our scouts couldn't get the rosters.").should('exist');
		cy.contains('button', 'Retry').should('exist');
		cy.contains('Skip for now').should('not.exist');
	});
});
