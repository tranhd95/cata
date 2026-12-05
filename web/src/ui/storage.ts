// One small document kept in the browser's own database (IndexedDB), so that the library and the
// drafts are still there after a reload. The browser can clear it, so it is not a safe place for the
// only copy of anything; "Export library" is for that.

// The simulated amp (dev server, ?sim) keeps its drafts apart, so that none can reach the real amp.
const DATABASE = import.meta.env.DEV && new URLSearchParams(location.search).has("sim") ? "cata-sim" : "cata";
const STORE = "documents";

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

function done<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/** The stored document, or null if there is none or the database cannot be used. */
export async function load<T>(key: string): Promise<T | null> {
	try {
		const database = await open();
		const value = await done(database.transaction(STORE).objectStore(STORE).get(key));
		database.close();
		return (value as T | undefined) ?? null;
	} catch {
		return null;
	}
}

/** Store the document. True if it worked. */
export async function store(key: string, value: unknown): Promise<boolean> {
	try {
		const database = await open();
		await done(database.transaction(STORE, "readwrite").objectStore(STORE).put(value, key));
		database.close();
		return true;
	} catch {
		return false;
	}
}

/** Ask the browser not to clear this site's data when it runs short of space. It may say no. */
export async function keepStorage(): Promise<boolean> {
	try {
		return (await navigator.storage?.persist?.()) ?? false;
	} catch {
		return false;
	}
}
