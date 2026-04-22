class LRUCache {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 500;
    this.defaultTtl = options.defaultTtl || 10_000;

    this.store = new Map();

    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  _touch(key, entry) {
    this.store.delete(key);
    this.store.set(key, entry);
  }

  _evictLRU() {
    const oldestKey = this.store.keys().next().value;
    if (oldestKey !== undefined) {
      this.store.delete(oldestKey);
      this.evictions++;
    }
  }

  get(key, { allowStale = false } = {}) {
    const entry = this.store.get(key);

    if (!entry) {
      this.misses++;
      return null;
    }

    const now = Date.now();
    const isExpired = now > entry.expiresAt;

    if (isExpired && !allowStale) {
      this.misses++;
      return null;
    }

    this._touch(key, entry);
    this.hits++;

    return {
      value: entry.value,
      isStale: isExpired,
      expiresAt: entry.expiresAt,
    };
  }

  set(key, value, ttlMs = this.defaultTtl) {
    if (this.store.size >= this.maxSize && !this.store.has(key)) {
      this._evictLRU();
    }

    const entry = {
      value,
      expiresAt: Date.now() + ttlMs,
      fetchingAt: null,
    };

    this.store.delete(key);
    this.store.set(key, entry);

    return this;
  }

  delete(key) {
    return this.store.delete(key);
  }
  has(key) {
    const result = this.get(key);
    return result !== null;
  }

  async getOrFetch(key, fetchFn, { ttlMs = this.defaultTtl } = {}) {
    const now = Date.now();

    const cached = this.get(key);
    if (cached && !cached.isStale) {
      return cached.value;
    }

    const existingEntry = this.store.get(key);
    const isSomeoneAlreadyFetching =
      existingEntry?.fetchingAt && now - existingEntry.fetchingAt < 5000;

    if (isSomeoneAlreadyFetching && existingEntry) {
      this.hits++;
      return existingEntry.value;
    }
    if (existingEntry) {
      existingEntry.fetchingAt = now;
    } else {
      this.store.set(key, {
        value: null,
        expiresAt: 0,
        fetchingAt: now,
      });
    }
    try {
      const freshValue = await fetchFn();

      this.set(key, freshValue, ttlMs);

      return freshValue;
    } catch (err) {
      const entry = this.store.get(key);
      if (entry) entry.fetchingAt = null;

      if (existingEntry?.value !== undefined && existingEntry.value !== null) {
        return existingEntry.value;
      }

      throw err;
    }
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      size: this.store.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? ((this.hits / total) * 100).toFixed(1) + "%" : "0%",
    };
  }

  clear() {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
}

const cache = new LRUCache({
  maxSize: 500,
  defaultTtl: 10_000,
});

module.exports = cache;
