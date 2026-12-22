import type { LocaleCode } from '../../i18n/locales';
import { espnTeamLogo } from '../teamLogo';

interface StripTeam {
	name: string;
	names?: Partial<Record<LocaleCode, string>>;
	abbr: string;
	logo: string;
	color: string;
}

const team = (name: string, abbr: string, logoPath: string, color: string, names?: StripTeam['names']): StripTeam => (
	{ name, abbr, logo: espnTeamLogo(logoPath), color, names }
);

const catalog = {
	eagles: team('Philadelphia Eagles', 'PHI', 'nfl/500/phi', '#004C54'),
	phillies: team('Philadelphia Phillies', 'PHI', 'mlb/500/phi', '#E81828'),
	flyers: team('Philadelphia Flyers', 'PHI', 'nhl/500/phi', '#F74902'),
	sixers: team('Philadelphia 76ers', 'PHI', 'nba/500/phi', '#006BB6'),
	celtics: team('Boston Celtics', 'BOS', 'nba/500/bos', '#007A33'),
	redSox: team('Boston Red Sox', 'BOS', 'mlb/500/bos', '#BD3039'),
	chiefs: team('Kansas City Chiefs', 'KC', 'nfl/500/kc', '#E31837'),
	lakers: team('Los Angeles Lakers', 'LAL', 'nba/500/lal', '#552583', { ja: 'ロサンゼルス・レイカーズ', 'zh-CN': '洛杉矶湖人', 'zh-TW': '洛杉磯湖人' }),
	warriors: team('Golden State Warriors', 'GS', 'nba/500/gs', '#1D428A', { 'zh-CN': '金州勇士', 'zh-TW': '金州勇士' }),
	heat: team('Miami Heat', 'MIA', 'nba/500/mia', '#98002E'),
	bulls: team('Chicago Bulls', 'CHI', 'nba/500/chi', '#CE1141', { 'zh-CN': '芝加哥公牛' }),
	rockets: team('Houston Rockets', 'HOU', 'nba/500/hou', '#CE1141', { 'zh-CN': '休斯敦火箭' }),
	spurs: team('San Antonio Spurs', 'SA', 'nba/500/sa', '#C4CED4'),
	dodgers: team('Los Angeles Dodgers', 'LAD', 'mlb/500/lad', '#005A9C', { ja: 'ロサンゼルス・ドジャース', ko: 'LA 다저스', 'zh-TW': '洛杉磯道奇' }),
	angels: team('Los Angeles Angels', 'LAA', 'mlb/500/laa', '#BA0021', { ja: 'ロサンゼルス・エンゼルス' }),
	mariners: team('Seattle Mariners', 'SEA', 'mlb/500/sea', '#0C2C56', { ja: 'シアトル・マリナーズ' }),
	yankees: team('New York Yankees', 'NYY', 'mlb/500/nyy', '#0C2340', { ja: 'ニューヨーク・ヤンキース', 'zh-TW': '紐約洋基' }),
	mets: team('New York Mets', 'NYM', 'mlb/500/nym', '#002D72', { ja: 'ニューヨーク・メッツ' }),
	cubs: team('Chicago Cubs', 'CHC', 'mlb/500/chc', '#0E3386', { ja: 'シカゴ・カブス' }),
	giants: team('San Francisco Giants', 'SF', 'mlb/500/sf', '#FD5A1E', { ko: '샌프란시스코 자이언츠' }),
	interMiami: team('Inter Miami CF', 'MIA', 'soccer/500/20232', '#F7B5CD'),
	lafc: team('LAFC', 'LAFC', 'soccer/500/18966', '#C39E6D'),
	arsenal: team('Arsenal', 'ARS', 'soccer/500/359', '#EF0107'),
	manCity: team('Manchester City', 'MCI', 'soccer/500/382', '#6CABDD'),
	manUnited: team('Manchester United', 'MAN', 'soccer/500/360', '#DA291C', { 'zh-CN': '曼联', 'zh-TW': '曼聯' }),
	liverpool: team('Liverpool', 'LIV', 'soccer/500/364', '#C8102E', { ko: '리버풀', 'zh-CN': '利物浦', 'zh-TW': '利物浦' }),
	tottenham: team('Tottenham Hotspur', 'TOT', 'soccer/500/367', '#132257', { ko: '토트넘 홋스퍼' }),
	realMadrid: team('Real Madrid', 'RMA', 'soccer/500/86', '#FEBE10', { 'zh-CN': '皇家马德里', 'zh-TW': '皇家馬德里' }),
	barcelona: team('Barcelona', 'BAR', 'soccer/500/83', '#A50044', { 'zh-CN': '巴塞罗那' }),
	bayern: team('Bayern Munich', 'MUN', 'soccer/500/132', '#DC052D', { de: 'FC Bayern München', ko: '바이에른 뮌헨' }),
	dortmund: team('Borussia Dortmund', 'DOR', 'soccer/500/124', '#FDE100'),
	schalke: team('Schalke 04', 'S04', 'soccer/500/133', '#004D9D', { de: 'FC Schalke 04' }),
	leverkusen: team('Bayer Leverkusen', 'B04', 'soccer/500/131', '#E32221', { de: 'Bayer 04 Leverkusen' }),
	frankfurt: team('Eintracht Frankfurt', 'SGE', 'soccer/500/125', '#E1000F'),
	stuttgart: team('VfB Stuttgart', 'VFB', 'soccer/500/134', '#E32219'),
	bremen: team('Werder Bremen', 'SVW', 'soccer/500/137', '#1D9053', { de: 'SV Werder Bremen' }),
	cologne: team('FC Cologne', 'KOE', 'soccer/500/122', '#ED1C24', { de: '1. FC Köln' }),
	hamburg: team('Hamburg SV', 'HSV', 'soccer/500/127', '#005CA9', { de: 'Hamburger SV' }),
	milan: team('AC Milan', 'MIL', 'soccer/500/103', '#FB090B', { it: 'Milan' }),
	inter: team('Internazionale', 'INT', 'soccer/500/110', '#0068A8', { it: 'Inter' }),
	juventus: team('Juventus', 'JUV', 'soccer/500/111', '#000000'),
	napoli: team('Napoli', 'NAP', 'soccer/500/114', '#12A0D7'),
	roma: team('AS Roma', 'ROMA', 'soccer/500/104', '#8E1F2F', { it: 'Roma' }),
	lazio: team('Lazio', 'LAZ', 'soccer/500/112', '#87D8F7'),
	atalanta: team('Atalanta', 'ATA', 'soccer/500/105', '#1E71B8'),
	fiorentina: team('Fiorentina', 'FIO', 'soccer/500/109', '#482E92'),
	torino: team('Torino', 'TOR', 'soccer/500/239', '#8A1E41'),
	bologna: team('Bologna', 'BOL', 'soccer/500/107', '#04043D'),
	america: team('América', 'AME', 'soccer/500/227', '#FFD100'),
	cruzAzul: team('Cruz Azul', 'CAZ', 'soccer/500/218', '#0033A0'),
	pumas: team('Pumas UNAM', 'UNAM', 'soccer/500/233', '#002B5C'),
	chivas: team('Guadalajara', 'GDL', 'soccer/500/219', '#CD1126', { es: 'Chivas' }),
	tigres: team('Tigres UANL', 'UANL', 'soccer/500/232', '#FDB913'),
	psg: team('Paris Saint-Germain', 'PSG', 'soccer/500/160', '#004170', { ko: '파리 생제르맹' }),
	marseille: team('Marseille', 'OLM', 'soccer/500/176', '#2FAEE0', { fr: 'Olympique de Marseille' }),
	lyon: team('Lyon', 'LYON', 'soccer/500/167', '#0B3D91', { fr: 'Olympique lyonnais' }),
	lille: team('Lille', 'LILL', 'soccer/500/166', '#E01E13', { fr: 'LOSC Lille' }),
	lens: team('Lens', 'RCL', 'soccer/500/175', '#E91514', { fr: 'RC Lens' }),
	rennes: team('Rennes', 'REN', 'soccer/500/169', '#E13327', { fr: 'Stade rennais' }),
	benfica: team('Benfica', 'SLB', 'soccer/500/1929', '#E30613', { 'pt-PT': 'SL Benfica' }),
	sporting: team('Sporting CP', 'SCP', 'soccer/500/2250', '#008057'),
	porto: team('FC Porto', 'FCP', 'soccer/500/437', '#00428C'),
	germany: team('Germany', 'GER', 'countries/500/ger', '#000000', { de: 'Deutschland' }),
	mexico: team('Mexico', 'MEX', 'countries/500/mex', '#006847', { es: 'México' }),
	argentina: team('Argentina', 'ARG', 'countries/500/arg', '#74ACDF'),
	france: team('France', 'FRA', 'countries/500/fra', '#002395'),
	japan: team('Japan', 'JPN', 'countries/500/jpn', '#BC002D', { ja: '日本' }),
	southKorea: team('South Korea', 'KOR', 'countries/500/kor', '#CD2E3A', { ko: '대한민국' }),
	brazil: team('Brazil', 'BRA', 'countries/500/bra', '#FFDC02', { 'pt-BR': 'Brasil' }),
	portugal: team('Portugal', 'POR', 'countries/500/por', '#C8102E'),
	chineseTaipei: team('Chinese Taipei', 'TPE', 'countries/500/tpo', '#003149', { 'zh-TW': '中華台北' }),
} satisfies Record<string, StripTeam>;

type TeamKey = keyof typeof catalog;

const rows: Record<LocaleCode, TeamKey[]> = {
	en: ['eagles', 'phillies', 'flyers', 'sixers', 'celtics', 'redSox', 'chiefs', 'lakers', 'arsenal', 'manCity'],
	de: ['bayern', 'dortmund', 'schalke', 'leverkusen', 'frankfurt', 'stuttgart', 'bremen', 'cologne', 'hamburg', 'germany'],
	es: ['america', 'cruzAzul', 'pumas', 'chivas', 'tigres', 'mexico', 'argentina', 'realMadrid', 'barcelona', 'interMiami'],
	fil: ['lakers', 'warriors', 'celtics', 'heat', 'bulls', 'manUnited', 'liverpool', 'arsenal', 'realMadrid', 'barcelona'],
	fr: ['psg', 'marseille', 'lyon', 'lille', 'lens', 'rennes', 'france', 'spurs', 'realMadrid'],
	it: ['milan', 'inter', 'juventus', 'napoli', 'roma', 'lazio', 'atalanta', 'fiorentina', 'torino', 'bologna'],
	ja: ['dodgers', 'japan', 'angels', 'mariners', 'yankees', 'cubs', 'mets', 'lakers'],
	ko: ['southKorea', 'lafc', 'tottenham', 'bayern', 'psg', 'dodgers', 'giants', 'liverpool'],
	'pt-BR': ['brazil', 'realMadrid', 'barcelona', 'liverpool', 'arsenal', 'manUnited', 'psg', 'manCity', 'lakers'],
	'pt-PT': ['benfica', 'sporting', 'porto', 'portugal', 'manUnited', 'manCity', 'liverpool', 'realMadrid', 'barcelona'],
	'zh-CN': ['lakers', 'warriors', 'rockets', 'bulls', 'realMadrid', 'barcelona', 'manUnited', 'liverpool'],
	'zh-TW': ['chineseTaipei', 'yankees', 'dodgers', 'lakers', 'warriors', 'manUnited', 'liverpool', 'realMadrid'],
};

export const teamStripTeams = (locale: LocaleCode) => rows[locale].map(key => {
	const { names, ...entry } = catalog[key];
	return { ...entry, name: names?.[locale] ?? entry.name };
});
