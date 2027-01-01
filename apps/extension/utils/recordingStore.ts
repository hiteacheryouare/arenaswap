const databaseName = 'arenaswap-recording';
const storeName = 'lines';

const settled = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
	request.addEventListener('success', () => resolve(request.result));
	request.addEventListener('error', () => reject(request.error));
});

const openDatabase = (): Promise<IDBDatabase> => {
	const request = indexedDB.open(databaseName, 1);
	request.addEventListener('upgradeneeded', () => request.result.createObjectStore(storeName, { autoIncrement: true }));
	return settled(request);
};

const withLines = async <T>(mode: IDBTransactionMode, run: (lines: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
	const database = await openDatabase();
	try {
		const transaction = database.transaction(storeName, mode);
		const finished = new Promise<void>((resolve, reject) => {
			transaction.addEventListener('complete', () => resolve());
			transaction.addEventListener('abort', () => reject(transaction.error));
		});
		const [result] = await Promise.all([settled(run(transaction.objectStore(storeName))), finished]);
		return result;
	} finally {
		database.close();
	}
};

export const appendRecordedLine = async (line: Uint8Array<ArrayBuffer>): Promise<void> => {
	await withLines('readwrite', lines => lines.add(line));
};

export const readRecordedLines = (): Promise<Uint8Array<ArrayBuffer>[]> => withLines('readonly', lines => lines.getAll());

export const clearRecordedLines = (): Promise<void> => withLines('readwrite', lines => lines.clear());
