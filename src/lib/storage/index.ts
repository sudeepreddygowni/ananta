import { openStore } from "./indexeddb";
import type { AnantaStore } from "./types";

let store: Promise<AnantaStore> | undefined;
/** The one place that chooses a storage backend. */
export const getStore = (): Promise<AnantaStore> => (store ??= openStore().catch((e) => { store = undefined; throw e; }));
export type { AnantaStore };
