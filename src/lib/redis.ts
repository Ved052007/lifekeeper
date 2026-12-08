import { Redis as UpstashRedis } from '@upstash/redis';

type MemoryEntry = { value: unknown; expiresAt?: number };

const memoryStore = new Map<string, MemoryEntry>();
const MAX_MEMORY_KEYS = 10_000;

let cachedUpstashClient: UpstashRedis | null | undefined;

function getUpstashClient(): UpstashRedis | null {
  if (cachedUpstashClient !== undefined) {
    return cachedUpstashClient;
  }
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token && url.startsWith('https://')) {
    cachedUpstashClient = new UpstashRedis({ url, token });
  } else {
    cachedUpstashClient = null;
  }
  return cachedUpstashClient;
}

export function isDistributedRedisConfigured(): boolean {
  return Boolean(getUpstashClient());
}

function pruneMemoryStore() {
  if (memoryStore.size <= MAX_MEMORY_KEYS) return;
  const now = Date.now();
  for (const [k, v] of memoryStore.entries()) {
    if (v.expiresAt && v.expiresAt <= now) {
      memoryStore.delete(k);
    }
  }
}

function getMemoryEntry(k: string): unknown {
  const entry = memoryStore.get(k);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    memoryStore.delete(k);
    return null;
  }
  return entry.value;
}

export const redis = {
  get: async <T = unknown>(k: string): Promise<T | null> => {
    const client = getUpstashClient();
    if (client) {
      return (await client.get<T>(k)) ?? null;
    }
    return getMemoryEntry(k) as T | null;
  },

  set: async (
    k: string,
    v: unknown,
    opts?: { ex?: number; px?: number } | string,
    ttl?: number
  ) => {
    const client = getUpstashClient();
    if (client) {
      if (typeof opts === 'object' && opts) {
        if (opts.ex) return await client.set(k, v, { ex: opts.ex });
        if (opts.px) return await client.set(k, v, { px: opts.px });
      } else if (opts === 'EX' && typeof ttl === 'number') {
        return await client.set(k, v, { ex: ttl });
      }
      return await client.set(k, v);
    }

    pruneMemoryStore();
    let expiresAt: number | undefined;
    if (typeof opts === 'object' && opts) {
      if (opts.ex) expiresAt = Date.now() + opts.ex * 1000;
      if (opts.px) expiresAt = Date.now() + opts.px;
    } else if (opts === 'EX' && typeof ttl === 'number') {
      expiresAt = Date.now() + ttl * 1000;
    }
    memoryStore.set(k, { value: v, expiresAt });
    return 'OK';
  },

  setex: async (k: string, seconds: number, v: unknown) => {
    const client = getUpstashClient();
    if (client) {
      return await client.setex(k, seconds, v);
    }
    pruneMemoryStore();
    memoryStore.set(k, { value: v, expiresAt: Date.now() + seconds * 1000 });
    return 'OK';
  },

  del: async (...keys: string[]) => {
    if (keys.length === 0) return 0;
    const client = getUpstashClient();
    if (client) {
      return await client.del(...keys);
    }
    let count = 0;
    for (const k of keys) {
      if (memoryStore.delete(k)) count++;
    }
    return count;
  },

  incr: async (k: string) => {
    const client = getUpstashClient();
    if (client) {
      return await client.incr(k);
    }
    pruneMemoryStore();
    const existing = memoryStore.get(k);
    const now = Date.now();
    const isExpired = existing?.expiresAt ? existing.expiresAt <= now : false;
    const current = isExpired ? 0 : Number(existing?.value || 0);
    const next = current + 1;
    memoryStore.set(k, {
      value: next,
      expiresAt: isExpired ? undefined : existing?.expiresAt,
    });
    return next;
  },

  expire: async (k: string, seconds: number) => {
    const client = getUpstashClient();
    if (client) {
      return await client.expire(k, seconds);
    }
    const val = getMemoryEntry(k);
    if (val === null) return 0;
    memoryStore.set(k, { value: val, expiresAt: Date.now() + seconds * 1000 });
    return 1;
  },

  ttl: async (k: string) => {
    const client = getUpstashClient();
    if (client) {
      return await client.ttl(k);
    }
    const entry = memoryStore.get(k);
    if (!entry || !entry.expiresAt) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  },

  keys: async (pattern = '*') => {
    const client = getUpstashClient();
    if (client) {
      return await client.keys(pattern);
    }
    if (pattern === '*') return Array.from(memoryStore.keys());
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return Array.from(memoryStore.keys()).filter((k) => regex.test(k));
  },

  exists: async (...keys: string[]) => {
    if (keys.length === 0) return 0;
    const client = getUpstashClient();
    if (client) {
      return await client.exists(...keys);
    }
    return keys.filter((k) => getMemoryEntry(k) !== null).length;
  },

  flushall: async () => {
    const client = getUpstashClient();
    if (client) {
      return await client.flushall();
    }
    memoryStore.clear();
    return 'OK';
  },

  ping: async () => {
    const client = getUpstashClient();
    if (client) {
      return await client.ping();
    }
    return 'PONG';
  },
};

export default redis;
