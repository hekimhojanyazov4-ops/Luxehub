import { BASE_URL, publicApi } from "./client";

const CACHE_PREFIX = "luxehub:public-api:v1:";
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 24;
const pendingRequests = new Map();

function getCacheKey(path, params) {
    const query = Object.entries(params || {})
        .sort(([left], [right]) => left.localeCompare(right))
        .map(
            ([key, value]) =>
                `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
        )
        .join("&");

    return `${CACHE_PREFIX}${BASE_URL}:${path}${query ? `?${query}` : ""}`;
}

function removeCacheEntry(key) {
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.warn("Unable to remove an expired public-data cache entry.", error);
    }
}

function readCacheEntry(key) {
    let raw;
    try {
        raw = localStorage.getItem(key);
    } catch (error) {
        console.warn("Unable to read the public-data cache.", error);
        return undefined;
    }

    if (!raw) return undefined;

    try {
        const entry = JSON.parse(raw);
        if (
            !entry ||
            !Number.isFinite(entry.expiresAt) ||
            entry.expiresAt <= Date.now() ||
            !Object.prototype.hasOwnProperty.call(entry, "data")
        ) {
            removeCacheEntry(key);
            return undefined;
        }

        return entry.data;
    } catch (error) {
        console.warn("Unable to parse the public-data cache.", error);
        removeCacheEntry(key);
        return undefined;
    }
}

function trimCache(protectedKey) {
    const entries = [];
    const expiredKeys = [];

    try {
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (!key?.startsWith(CACHE_PREFIX)) continue;

            try {
                const entry = JSON.parse(localStorage.getItem(key));
                if (!Number.isFinite(entry?.expiresAt) || entry.expiresAt <= Date.now()) {
                    expiredKeys.push(key);
                } else {
                    entries.push({ key, expiresAt: entry.expiresAt });
                }
            } catch {
                expiredKeys.push(key);
            }
        }

        expiredKeys.forEach((key) => localStorage.removeItem(key));
        entries.sort((left, right) => left.expiresAt - right.expiresAt);

        while (entries.length >= MAX_CACHE_ENTRIES) {
            const oldest = entries.shift();
            if (oldest.key !== protectedKey) {
                localStorage.removeItem(oldest.key);
            }
        }
    } catch (error) {
        console.warn("Unable to trim the public-data cache.", error);
    }
}

function writeCacheEntry(key, data) {
    try {
        trimCache(key);
        localStorage.setItem(
            key,
            JSON.stringify({ expiresAt: Date.now() + CACHE_TTL_MS, data }),
        );
    } catch (error) {
        console.warn("Unable to save public data to the browser cache.", error);
    }
}

export async function getPublicData(path, params = {}) {
    const key = getCacheKey(path, params);
    const cachedData = readCacheEntry(key);

    if (cachedData !== undefined) return cachedData;

    if (pendingRequests.has(key)) return pendingRequests.get(key);

    const request = publicApi
        .get(path, { params })
        .then(({ data }) => {
            writeCacheEntry(key, data);
            return data;
        })
        .finally(() => pendingRequests.delete(key));

    pendingRequests.set(key, request);
    return request;
}

export function invalidatePublicApiCache() {
    const keys = [];

    try {
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (key?.startsWith(CACHE_PREFIX)) keys.push(key);
        }

        keys.forEach((key) => localStorage.removeItem(key));
    } catch (error) {
        console.warn("Unable to invalidate the public-data cache.", error);
    }
}
