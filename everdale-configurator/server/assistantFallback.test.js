import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config/productConfig.js';
import { validateToolCalls } from '../src/config/aiToolSchema.js';
import { generateQuotePdf } from '../src/utils/quotePdfGenerator.js';
import { runAssistantFallback } from './assistantFallback.js';
import { createApp } from './index.js';

const tempFiles = [];

afterEach(() => {
  while (tempFiles.length > 0) {
    const dir = tempFiles.pop();
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('assistantFallback & Hono API + PDF generator', () => {
  it('styles a 49" navy vanity with brass hardware under $1,400 into valid Zod tool calls', () => {
    const result = runAssistantFallback({
      messages: [
        {
          role: 'user',
          content: 'Style a 49″ navy vanity with brass hardware under $1,400',
        },
      ],
      currentConfig: DEFAULT_CONFIG,
    });

    expect(result.provider).toBe('fallback');
    expect(result.suggestedConfig.width).toBe('49');
    expect(result.suggestedConfig.finish).toBe('midnight-blue');
    expect(result.suggestedConfig.hardware).toBe('antique-brass');
    expect(result.quote.subtotal).toBeLessThanOrEqual(1400);

    const validated = validateToolCalls(result.toolCalls);
    expect(validated.errors).toEqual([]);
    expect(result.toolCalls.some((t) => t.name === 'recommend_within_budget')).toBe(true);
    expect(result.toolCalls.some((t) => t.name === 'update_configuration')).toBe(true);
  });

  it('switches to night mood and opens the top drawer cleanly', () => {
    const result = runAssistantFallback({
      messages: [
        {
          role: 'user',
          content: 'Switch to night mood & open top drawer',
        },
      ],
      currentConfig: DEFAULT_CONFIG,
    });

    const lightingCall = result.toolCalls.find((t) => t.name === 'set_lighting_mode');
    const drawerCall = result.toolCalls.find((t) => t.name === 'toggle_drawer');

    expect(lightingCall).toEqual({
      name: 'set_lighting_mode',
      arguments: { mode: 'night', preset: 'evening' },
    });
    expect(drawerCall).toEqual({
      name: 'toggle_drawer',
      arguments: { target: 'd1', open: true },
    });
    expect(result.suggestedConfig.lighting).toBe('evening');
  });

  it('handles compact 24" spa setup, camera presets, and 61" double vanity drawer targeting', () => {
    const spa = runAssistantFallback({
      messages: [{ role: 'user', content: 'Recommend a compact 24″ spa setup' }],
      currentConfig: DEFAULT_CONFIG,
    });
    expect(spa.suggestedConfig.width).toBe('24');
    expect(spa.suggestedConfig.finish).toBe('evergreen-fog');
    expect(spa.suggestedConfig.countertop).toBe('carrara-marble');
    expect(spa.suggestedConfig.mirror).toBe('led-backlit');

    const camAndDrawer = runAssistantFallback({
      messages: [
        {
          role: 'user',
          content: 'Show basin view, switch to daylight studio lighting, and open right bottom drawer',
        },
      ],
      currentConfig: { ...DEFAULT_CONFIG, width: '61' },
    });

    expect(camAndDrawer.toolCalls).toContainEqual({
      name: 'set_camera_preset',
      arguments: { preset: 'top' },
    });
    expect(camAndDrawer.toolCalls).toContainEqual({
      name: 'set_lighting_mode',
      arguments: { mode: 'day', preset: 'studio' },
    });
    expect(camAndDrawer.toolCalls).toContainEqual({
      name: 'toggle_drawer',
      arguments: { target: 'R2', open: true },
    });
  });

  it('persists and retrieves quotes via POST /api/quotes and GET /api/quotes/:id', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'everdale-quotes-'));
    tempFiles.push(tmpDir);
    const quotesFilePath = path.join(tmpDir, 'quotes.json');
    const app = createApp({ quotesFilePath });

    const postRes = await app.request('/api/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          ...DEFAULT_CONFIG,
          width: '49',
          finish: 'midnight-blue',
          hardware: 'brushed-gold',
        },
        customer: {
          name: 'Alex Rivera',
          email: 'alex@example.com',
          projectName: 'Primary Bath Remodel',
        },
        shareUrl: 'http://localhost:5173/?width=49&finish=midnight-blue',
      }),
    });

    expect(postRes.status).toBe(201);
    const created = await postRes.json();
    expect(created.id).toMatch(/^EVD-2026-\d{4}$/);
    expect(created.quote.dimensions.widthIn).toBe(49);
    expect(created.customer.name).toBe('Alex Rivera');

    const getRes = await app.request(`/api/quotes/${created.id}`);
    expect(getRes.status).toBe(200);
    const fetched = await getRes.json();
    expect(fetched.id).toBe(created.id);
    expect(fetched.quote.grandTotal).toBe(created.quote.grandTotal);

    const missingRes = await app.request('/api/quotes/EVD-2026-0000');
    expect(missingRes.status).toBe(404);

    const assistantRes = await app.request('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [
          {
            role: 'user',
            content: 'Configure a 49-inch navy vanity with brass hardware and switch to night lighting',
          },
        ],
        currentConfig: DEFAULT_CONFIG,
      }),
    });
    expect(assistantRes.status).toBe(200);
    const assistantBody = await assistantRes.json();
    expect(assistantBody.suggestedConfig.width).toBe('49');
    expect(assistantBody.suggestedConfig.finish).toBe('midnight-blue');
    expect(assistantBody.toolCalls.some((t) => t.name === 'set_lighting_mode')).toBe(true);
  });

  it('generates a valid branded PDF quote document with embedded 3D snapshot', () => {
    // Valid 1x1 PNG data URL representing captureSnapshot() output
    const samplePngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const pdfResult = generateQuotePdf({
      quoteId: 'EVD-2026-8842',
      config: {
        ...DEFAULT_CONFIG,
        width: '49',
        finish: 'midnight-blue',
        hardware: 'antique-brass',
      },
      snapshotDataUrl: samplePngDataUrl,
      shareUrl: 'http://localhost:5173/?width=49&finish=midnight-blue',
      customer: {
        name: 'Jordan Lee',
        email: 'jordan@example.com',
        projectName: 'Guest Suite Renovation',
        notes: 'Deliver to side entrance.',
      },
      autoSave: false,
    });

    expect(pdfResult.filename).toBe('Everdale-Quote-EVD-2026-8842.pdf');
    expect(pdfResult.quote.dimensions.widthIn).toBe(49);
    const bytes = new Uint8Array(pdfResult.arrayBuffer);
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it('supports Roslin cabinet sizing (30/36/48), Deep Blue/Pearl Gray finishes, doors, budget solver & Roslin PDF', () => {
    const roslinRes = runAssistantFallback({
      messages: [
        {
          role: 'user',
          content: 'Configure a 36″ Deep Blue Roslin cabinet and open doors and drawers in night mood',
        },
      ],
      currentConfig: { ...DEFAULT_CONFIG, product: 'roslin-series', width: '30', finish: 'deep-blue' },
    });

    expect(roslinRes.suggestedConfig.product).toBe('roslin-series');
    expect(roslinRes.suggestedConfig.width).toBe('36');
    expect(roslinRes.suggestedConfig.finish).toBe('deep-blue');
    expect(roslinRes.quote.subtotal).toBe(439);
    expect(roslinRes.toolCalls).toContainEqual({
      name: 'toggle_drawer',
      arguments: { target: 'all', open: true },
    });

    const budgetRes = runAssistantFallback({
      messages: [{ role: 'user', content: 'What Roslin cabinet fits under $450?' }],
      currentConfig: { ...DEFAULT_CONFIG, product: 'roslin-series', width: '48', finish: 'pearl-gray' },
    });
    expect(budgetRes.suggestedConfig.width).toBe('36');
    expect(budgetRes.quote.subtotal).toBe(439);

    const roslinPdf = generateQuotePdf({
      quoteId: 'EVD-2026-9901',
      config: roslinRes.suggestedConfig,
      autoSave: false,
    });
    expect(roslinPdf.filename).toBe('Roslin-Quote-EVD-2026-9901.pdf');
    expect(roslinPdf.quote.isRoslin).toBe(true);
  });
});

