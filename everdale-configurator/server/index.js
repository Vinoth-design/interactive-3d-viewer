/**
 * Everdale Bath Studio API Server (Hono + @hono/node-server)
 * Port 3001 (proxied via Vite /api)
 *
 * Endpoints:
 *   GET  /api/health
 *   POST /api/showroom/estimate
 *   POST /api/quotes
 *   GET  /api/quotes/:id
 *   POST /api/assistant
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { estimate } from '../src/showroom/studio/estimate.js';
import showroom from '../src/showroom/studio/data.json' with { type: 'json' };
import {
  getGeminiTools,
  getOpenAITools,
  validateToolCalls,
} from '../src/config/aiToolSchema.js';
import { calculateQuote, normalizeConfig } from '../src/config/pricingEngine.js';
import { createQuoteStore, DEFAULT_QUOTES_FILE } from './quoteStore.js';
import {
  runAssistantFallback,
  solveWithinBudget,
} from './assistantFallback.js';

const SYSTEM_PROMPT = `You are the Bath Studio AI Design & Specification Concierge supporting two flagship PDP lines:
1) Everdale Vanity with Top (product="everdale-vanity", widths 24", 31", 37", 49", 61"; 19" depth; cabinet finishes evergreen-fog, matte-white, light-gray, midnight-blue, warm-beige; hardware antique-brass, matte-black, brushed-nickel, brushed-gold; countertops white-engineered-stone, carrara-marble, light-gray-quartz; faucets none, centerset-4; mirrors none, rectangle, arched, round, led-backlit; drawers d1/d2 or L1/L2/R1/R2).
2) St. Paul® Roslin Vanity Cabinet (product="roslin-series", cabinet-only series; widths 30", 36", 48"; 22" depth; finishes deep-blue, matte-white, pearl-gray; includes matte black bar pulls, soft-close doors doorL/doorR and drawers d1/d2 or L1/R1; styled top/faucet/mirror are visual previews only).
Always invoke structured tools when changing configuration, lighting, camera, doors/drawers, or recommending within a budget, and keep your text reply concise and helpful.`;

function applyToolCallsToConfig(baseConfig, toolCalls) {
  let next = normalizeConfig(baseConfig);
  for (const tc of toolCalls) {
    if (tc.name === 'update_configuration') {
      next = normalizeConfig({ ...next, ...tc.arguments });
    } else if (tc.name === 'set_lighting_mode' && tc.arguments.preset) {
      next = normalizeConfig({ ...next, lighting: tc.arguments.preset });
    } else if (tc.name === 'recommend_within_budget') {
      const hasExplicitUpdate = toolCalls.some((c) => c.name === 'update_configuration');
      if (!hasExplicitUpdate) {
        const solved = solveWithinBudget({
          maxBudget: tc.arguments.maxBudget,
          baseConfig: next,
          preferredWidth: tc.arguments.preferredWidth,
          preferredFinish: tc.arguments.preferredFinish,
          preferredHardware: tc.arguments.preferredHardware,
          preferredMirror: tc.arguments.includeMirror === false ? 'none' : null,
          preferredFaucet: tc.arguments.includeFaucet === false ? 'none' : null,
        });
        next = solved.config;
      }
    }
  }
  return next;
}

async function callGeminiAssistant({ messages, currentConfig, apiKey }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = (messages || []).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: `${SYSTEM_PROMPT}\nCurrent configuration JSON: ${JSON.stringify(normalizeConfig(currentConfig))}`,
          },
        ],
      },
      contents,
      tools: getGeminiTools(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error ${response.status}`);
  }

  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const textParts = [];
  const rawCalls = [];

  for (const part of parts) {
    if (typeof part.text === 'string' && part.text.trim()) {
      textParts.push(part.text.trim());
    }
    if (part.functionCall && part.functionCall.name) {
      rawCalls.push({
        name: part.functionCall.name,
        arguments: part.functionCall.args || {},
      });
    }
  }

  const { valid: toolCalls } = validateToolCalls(rawCalls);
  const suggestedConfig = applyToolCallsToConfig(currentConfig, toolCalls);
  const quote = calculateQuote(suggestedConfig);

  return {
    reply:
      textParts.join(' ') ||
      'Applied your requested Everdale showroom updates.',
    toolCalls,
    suggestedConfig,
    quote,
    provider: 'gemini',
  };
}

async function callOpenAIAssistant({ messages, currentConfig, apiKey }) {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: `${SYSTEM_PROMPT}\nCurrent configuration JSON: ${JSON.stringify(normalizeConfig(currentConfig))}`,
        },
        ...(messages || []).map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
        })),
      ],
      tools: getOpenAITools(),
      tool_choice: 'auto',
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error ${response.status}`);
  }

  const data = await response.json();
  const message = data?.choices?.[0]?.message || {};
  const rawCalls = (message.tool_calls || []).map((tc) => {
    let parsedArgs = {};
    try {
      parsedArgs = JSON.parse(tc.function?.arguments || '{}');
    } catch {
      parsedArgs = {};
    }
    return {
      name: tc.function?.name,
      arguments: parsedArgs,
    };
  });

  const { valid: toolCalls } = validateToolCalls(rawCalls);
  const suggestedConfig = applyToolCallsToConfig(currentConfig, toolCalls);
  const quote = calculateQuote(suggestedConfig);

  return {
    reply:
      (typeof message.content === 'string' && message.content.trim()) ||
      'Applied your requested Everdale showroom updates.',
    toolCalls,
    suggestedConfig,
    quote,
    provider: 'openai',
  };
}

export function createApp({ quotesFilePath = DEFAULT_QUOTES_FILE } = {}) {
  const app = new Hono();
  const quoteStore = createQuoteStore(quotesFilePath);

  app.use('/api/*', cors());

  app.get('/api/health', (c) => {
    const aiProvider = process.env.GEMINI_API_KEY
      ? 'gemini'
      : process.env.OPENAI_API_KEY
        ? 'openai'
        : 'fallback';
    return c.json({ ok: true, service: 'everdale-api', aiProvider });
  });

  // Keep the hosted showroom on the same demo pricing rules as the preview.
  app.post('/api/showroom/estimate', bodyLimit({ maxSize: 4096 }), async (c) => {
    c.header('Cache-Control', 'no-store');
    try {
      return c.json(estimate(await c.req.json(), showroom));
    } catch {
      return c.json({ error: 'Invalid showroom configuration' }, 400);
    }
  });

  app.post('/api/quotes', async (c) => {
    let body = {};
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body' }, 400);
    }

    const rawConfig =
      body && typeof body.config === 'object' && body.config !== null
        ? body.config
        : body;

    const saved = quoteStore.saveQuote({
      config: rawConfig,
      customer: body?.customer || {},
      shareUrl: body?.shareUrl || '',
      snapshotDataUrl: body?.snapshotDataUrl || null,
    });

    return c.json(saved, 201);
  });

  app.get('/api/quotes', (c) => {
    return c.json({ quotes: quoteStore.listQuotes() });
  });

  app.get('/api/quotes/:id', (c) => {
    const id = c.req.param('id');
    const record = quoteStore.getQuoteById(id);
    if (!record) {
      return c.json({ error: `Quote ${id} not found` }, 404);
    }
    return c.json(record);
  });

  app.post('/api/assistant', async (c) => {
    let body = {};
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body' }, 400);
    }

    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const currentConfig =
      body?.currentConfig && typeof body.currentConfig === 'object'
        ? body.currentConfig
        : {};

    if (messages.length === 0) {
      return c.json({ error: 'messages array is required' }, 400);
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      try {
        const result = await callGeminiAssistant({
          messages,
          currentConfig,
          apiKey: geminiKey,
        });
        return c.json(result);
      } catch {
        // Fall through to deterministic concierge fallback on transient API failure
      }
    }

    if (openaiKey) {
      try {
        const result = await callOpenAIAssistant({
          messages,
          currentConfig,
          apiKey: openaiKey,
        });
        return c.json(result);
      } catch {
        // Fall through to deterministic concierge fallback on transient API failure
      }
    }

    const fallbackResult = runAssistantFallback({ messages, currentConfig });
    return c.json(fallbackResult);
  });

  return app;
}

export const app = createApp();

const isDirectExecution =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectExecution && !process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3001;
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`Everdale API server listening on http://127.0.0.1:${info.port}`);
  });
}

export default app;
