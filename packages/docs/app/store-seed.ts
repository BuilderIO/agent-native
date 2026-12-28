import { createContext, useContext } from "react";

// The server draws this number when it renders a page and sends it along, so
// the HTML and the hydrated page shuffle the same way. It changes when the CDN
// refreshes the page and stays put for the rest of the visit.
const StoreSeedContext = createContext(0);

export const StoreSeedProvider = StoreSeedContext.Provider;

export function useStoreSeed(): number {
  return useContext(StoreSeedContext);
}

export function newStoreSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

// A draw from 0 up to 1 that depends only on the seed and the key.
export function seededDraw(seed: number, key: string): number {
  let hash = seed | 0;
  for (let index = 0; index < key.length; index++) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x5bd1e995);
    hash ^= hash >>> 15;
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
