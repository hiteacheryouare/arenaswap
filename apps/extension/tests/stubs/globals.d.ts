// Declares the WXT-injected `browser` global so unit-test compilations succeed without pulling
// in WXT's full type bundle.
/* eslint-disable @typescript-eslint/no-explicit-any */
declare const browser: {
	runtime: {
		id: string;
		getURL: (path: string) => string;
		getManifest: () => { version: string };
		sendMessage: (...args: unknown[]) => Promise<any>;
		onMessage: {
			addListener: (listener: (msg: any) => any) => void;
			removeListener: (listener: (msg: any) => any) => void;
		};
	};
	storage: {
		sync: {
			get: (keys: unknown) => Promise<any>;
			set: (items: unknown) => Promise<void>;
		};
		session: {
			get: (keys: unknown) => Promise<any>;
			set: (items: unknown) => Promise<void>;
		};
		local: {
			get: (keys: unknown) => Promise<any>;
			set: (items: unknown) => Promise<void>;
			onChanged: {
				addListener: (listener: (changes: Record<string, { newValue?: unknown }>) => void) => void;
				removeListener: (listener: (changes: Record<string, { newValue?: unknown }>) => void) => void;
			};
		};
	};
	tabs: {
		create: (createProperties: unknown) => Promise<any>;
		query: (queryInfo: unknown) => Promise<{ id?: number; title?: string; url?: string }[]>;
		update: (tabId: number, updateProperties: unknown) => Promise<any>;
		getCurrent: () => Promise<{ id?: number } | undefined>;
		remove: (tabId: number) => Promise<void>;
		onActivated: {
			addListener: (listener: (...args: unknown[]) => unknown) => void;
		};
	};
	permissions: {
		contains: (permissions: unknown) => Promise<boolean>;
		request: (permissions: unknown) => Promise<boolean>;
	};
	notifications: {
		create: (options: unknown) => Promise<string>;
	};
};

declare const defineBackground: (fn: () => unknown) => unknown;
