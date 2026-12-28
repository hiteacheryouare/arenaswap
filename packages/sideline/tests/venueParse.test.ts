import { parseVenueDetails } from '../src/venueParse';

const stadium = {
	gameInfo: {
		venue: {
			grass: true,
			images: [
				{ href: 'https://a.espncdn.com/i/venues/nfl/day/3814.jpg', rel: ['full', 'day'] },
				{ href: 'https://a.espncdn.com/i/venues/nfl/day/interior/3814.jpg', rel: ['full', 'day', 'interior'] },
			],
		},
	},
};

const arena = {
	gameInfo: { venue: { grass: false, images: [{ href: 'https://a.espncdn.com/i/venues/nba/day/1949.jpg', rel: ['full', 'day'] }] } },
};

describe('parseVenueDetails', () => {
	it('keeps both football photos, resized for the popup', () => {
		expect(parseVenueDetails(stadium, 'football')).toEqual({
			photos: {
				main: 'https://a.espncdn.com/combiner/i?img=/i/venues/nfl/day/3814.jpg&w=640',
				interior: 'https://a.espncdn.com/combiner/i?img=/i/venues/nfl/day/interior/3814.jpg&w=640',
			},
			surface: 'grass',
		});
	});

	it('keeps one photo for SoFi Stadium, whose outside photo is its inside photo', () => {
		const sofi = {
			gameInfo: {
				venue: {
					id: '7065',
					grass: false,
					images: [
						{ href: 'https://a.espncdn.com/i/venues/nfl/day/7065.jpg', rel: ['full', 'day'] },
						{ href: 'https://a.espncdn.com/i/venues/nfl/day/interior/7065.jpg', rel: ['full', 'day', 'interior'] },
					],
				},
			},
		};
		expect(parseVenueDetails(sofi, 'football')).toEqual({
			photos: { interior: 'https://a.espncdn.com/combiner/i?img=/i/venues/nfl/day/interior/7065.jpg&w=640' },
			surface: 'turf',
		});
	});

	it('swaps the Allegiant Stadium photos back, which are filed backwards', () => {
		const allegiant = {
			gameInfo: {
				venue: {
					id: '6501',
					grass: true,
					images: [
						{ href: 'https://a.espncdn.com/i/venues/nfl/day/6501.jpg', rel: ['full', 'day'] },
						{ href: 'https://a.espncdn.com/i/venues/nfl/day/interior/6501.jpg', rel: ['full', 'day', 'interior'] },
					],
				},
			},
		};
		expect(parseVenueDetails(allegiant, 'football')?.photos).toEqual({
			main: 'https://a.espncdn.com/combiner/i?img=/i/venues/nfl/day/interior/6501.jpg&w=640',
			interior: 'https://a.espncdn.com/combiner/i?img=/i/venues/nfl/day/6501.jpg&w=640',
		});
	});

	it('names the surface for football only', () => {
		expect(parseVenueDetails(arena, 'basketball')).toEqual({
			photos: { main: 'https://a.espncdn.com/combiner/i?img=/i/venues/nba/day/1949.jpg&w=640' },
		});
		expect(parseVenueDetails({ gameInfo: { venue: { grass: false } } }, 'football')).toEqual({ photos: {}, surface: 'turf' });
	});

	it('has nothing when there is no usable photo', () => {
		expect(parseVenueDetails({ gameInfo: { venue: { images: [] } } }, 'soccer')).toBeNull();
		expect(parseVenueDetails(undefined, 'soccer')).toBeNull();
		expect(parseVenueDetails({ gameInfo: { venue: { images: [{ href: 'https://example.com/a.jpg', rel: ['full'] }] } } }, 'hockey')).toBeNull();
	});
});
