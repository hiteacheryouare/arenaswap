import { translate, type plainMessageKey } from '../settingsCatalog';

export const cityName = (marketId: string): string => translate(`cities.${marketId}` as plainMessageKey);
