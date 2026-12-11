const DEFAULT_USD_KRW_RATE = 1400;
const CACHE_TTL_MS = 10 * 60 * 1000;

let cachedUsdKrwRate = null;
let lastFetchedAt = 0;
let inFlightPromise = null;
const listeners = new Set();

export const getUsdKrwRate = () => {
  if (cachedUsdKrwRate !== null) {
    return cachedUsdKrwRate;
  }
  return DEFAULT_USD_KRW_RATE;
};

export const subscribeUsdKrwRate = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const fetchUsdKrwRate = (force = false) => {
  const now = Date.now();
  if (!force && cachedUsdKrwRate !== null && now - lastFetchedAt < CACHE_TTL_MS) {
    return Promise.resolve(cachedUsdKrwRate);
  }
  if (inFlightPromise) {
    return inFlightPromise;
  }
  if (typeof fetch !== "function") {
    return Promise.resolve(getUsdKrwRate());
  }

  inFlightPromise = resolveLiveUsdKrwRate()
    .then((parsedRate) => {
      if (parsedRate !== null) {
        cachedUsdKrwRate = parsedRate;
        lastFetchedAt = Date.now();
        notifyListeners(parsedRate);
      }
      return getUsdKrwRate();
    })
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
};

// --- 내부 헬퍼 함수 ---

const EXCHANGE_RATE_ENDPOINTS = [
  {
    url: "https://open.er-api.com/v6/latest/USD",
    extract: (data) => data && data.rates && data.rates.KRW,
  },
  {
    url: "https://api.frankfurter.app/latest?from=USD&to=KRW",
    extract: (data) => data && data.rates && data.rates.KRW,
  },
  {
    url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
    extract: (data) => data && data.usd && data.usd.krw,
  },
];

async function resolveLiveUsdKrwRate() {
  for (const endpoint of EXCHANGE_RATE_ENDPOINTS) {
    try {
      const response = await fetchWithTimeout(endpoint.url, 4000);
      if (!response || !response.ok) continue;
      const data = await response.json();
      const rawRate = endpoint.extract(data);
      const parsed = parseInt(rawRate, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    } catch (e) {
      // 다음 환율 API로 폴백
    }
  }
  return null;
}

function fetchWithTimeout(url, timeoutMs) {
  if (typeof AbortController !== "function") {
    return fetch(url);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

function notifyListeners(rate) {
  listeners.forEach((listener) => {
    listener(rate);
  });
}
