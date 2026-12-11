/**
 * File-backed Quote Persistence Store (server/data/quotes.json)
 * Auto-creates data directory and JSON store on first write.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateQuote, normalizeConfig } from '../src/config/pricingEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_QUOTES_FILE = path.join(__dirname, 'data', 'quotes.json');

export function generateQuoteId(existingIds = new Set()) {
  const year = 2026;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `EVD-${year}-${num}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  const fallbackSuffix = Date.now().toString().slice(-4);
  return `EVD-${year}-${fallbackSuffix}`;
}

export function createQuoteStore(filePath = DEFAULT_QUOTES_FILE) {
  function ensureStore() {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify({ quotes: {} }, null, 2), 'utf8');
    }
  }

  function readAll() {
    ensureStore();
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.quotes && typeof parsed.quotes === 'object') {
        return parsed.quotes;
      }
      return {};
    } catch {
      return {};
    }
  }

  function writeAll(quotesMap) {
    ensureStore();
    fs.writeFileSync(filePath, JSON.stringify({ quotes: quotesMap }, null, 2), 'utf8');
  }

  function saveQuote({ config = {}, customer = {}, shareUrl = '', snapshotDataUrl = null } = {}) {
    const quotesMap = readAll();
    const existingIds = new Set(Object.keys(quotesMap));
    const id = generateQuoteId(existingIds);

    const normalizedConfig = normalizeConfig(config);
    const quote = calculateQuote(normalizedConfig);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const sanitizedCustomer = {
      name: typeof customer?.name === 'string' ? customer.name.trim().slice(0, 120) : '',
      email: typeof customer?.email === 'string' ? customer.email.trim().slice(0, 160) : '',
      projectName:
        typeof customer?.projectName === 'string' ? customer.projectName.trim().slice(0, 160) : '',
      notes: typeof customer?.notes === 'string' ? customer.notes.trim().slice(0, 500) : '',
    };

    const record = {
      id,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      config: normalizedConfig,
      quote,
      customer: sanitizedCustomer,
      shareUrl: typeof shareUrl === 'string' ? shareUrl : '',
      snapshotDataUrl:
        typeof snapshotDataUrl === 'string' && snapshotDataUrl.startsWith('data:image/')
          ? snapshotDataUrl
          : null,
    };

    quotesMap[id] = record;
    writeAll(quotesMap);
    return record;
  }

  function getQuoteById(id) {
    if (!id || typeof id !== 'string') return null;
    const quotesMap = readAll();
    const normalizedId = id.trim().toUpperCase();
    return quotesMap[normalizedId] || quotesMap[id] || null;
  }

  function listQuotes() {
    const quotesMap = readAll();
    return Object.values(quotesMap)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(({ snapshotDataUrl: _snap, ...rest }) => rest);
  }

  return {
    filePath,
    saveQuote,
    getQuoteById,
    listQuotes,
  };
}
