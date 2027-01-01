const settled = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
	request.addEventListener('success', () => resolve(request.result));
	request.addEventListener('error', () => reject(request.error));
});

export const createObjectStore = (databaseName: string, storeName: string, options?: IDBObjectStoreParameters) => {
	const openDatabase = (): Promise<IDBDatabase> => {
		const request = indexedDB.open(databaseName, 1);
		request.addEventListener('upgradeneeded', () => request.result.createObjectStore(storeName, options));
		return settled(request);
	};

	return async <T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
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
};
