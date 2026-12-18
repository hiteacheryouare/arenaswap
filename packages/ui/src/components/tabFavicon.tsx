import Crest from './crest';

// Quirk: Internal pages hand over chrome:// or about: icon URLs the popup is not allowed to load, so a
// favicon that fails falls back to the same globe as a tab that has none.
const tabFavicon = ({ url }: { url?: string }) => (
	<Crest logo={url || undefined} abbreviation='' icon='bi-globe2' className='tab-favicon' />
);

export default tabFavicon;
