import { describe, expect, it } from 'vitest';
import {
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  SCENE_FLOOR_PRESETS,
  SCENE_LIGHTING_PRESETS,
  SCENE_WALL_PRESETS,
  WIDTH_OPTIONS,
} from './productConfig.js';
import {
  CHANNEL_IDS,
  COUNTERTOP_IDS,
  FAUCET_IDS,
  FINISH_IDS,
  FLOOR_IDS,
  HARDWARE_IDS,
  LIGHTING_PRESET_IDS,
  MIRROR_IDS,
  WALL_IDS,
  WIDTH_IDS,
  getGeminiTools,
  getOpenAITools,
  validateToolCall,
  validateToolCalls,
} from './aiToolSchema.js';

describe('aiToolSchema', () => {
  it('mirrors all productConfig.js catalog IDs exactly', () => {
    expect(CHANNEL_IDS).toEqual(CHANNELS.map((c) => c.id));
    expect(WIDTH_IDS).toEqual(WIDTH_OPTIONS.filter((w) => !w.disabled).map((w) => w.id));
    expect(FINISH_IDS).toEqual(CABINET_FINISHES.map((f) => f.id));
    expect(HARDWARE_IDS).toEqual(HARDWARE_FINISHES.map((h) => h.id));
    expect(COUNTERTOP_IDS).toEqual(COUNTERTOP_FINISHES.map((c) => c.id));
    expect(FAUCET_IDS).toEqual(FAUCET_OPTIONS.map((f) => f.id));
    expect(MIRROR_IDS).toEqual(MIRROR_OPTIONS.map((m) => m.id));
    expect(WALL_IDS).toEqual(SCENE_WALL_PRESETS.map((w) => w.id));
    expect(FLOOR_IDS).toEqual(SCENE_FLOOR_PRESETS.map((f) => f.id));
    expect(LIGHTING_PRESET_IDS).toEqual(SCENE_LIGHTING_PRESETS.map((l) => l.id));
  });

  it('validates all 5 supported assistant tool call types', () => {
    const samples = [
      {
        name: 'update_configuration',
        arguments: {
          width: '49',
          finish: 'midnight-blue',
          hardware: 'antique-brass',
          faucetFinish: 'antique-brass',
          countertop: 'carrara-marble',
          mirror: 'arched',
          frame: 'antique-brass',
        },
      },
      {
        name: 'set_camera_preset',
        arguments: { preset: 'drawers' },
      },
      {
        name: 'toggle_drawer',
        arguments: { target: 'd1', open: true },
      },
      {
        name: 'set_lighting_mode',
        arguments: { mode: 'night', preset: 'evening' },
      },
      {
        name: 'recommend_within_budget',
        arguments: {
          maxBudget: 1400,
          preferredWidth: '49',
          preferredFinish: 'midnight-blue',
          preferredHardware: 'antique-brass',
        },
      },
    ];

    const result = validateToolCalls(samples);
    expect(result.errors).toEqual([]);
    expect(result.valid).toHaveLength(5);
  });

  it('rejects unknown catalog enums, unknown tool names, empty updates, and negative budgets', () => {
    expect(
      validateToolCall({
        name: 'update_configuration',
        arguments: { finish: 'emerald-invalid' },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'update_configuration',
        arguments: { width: '99' },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'update_configuration',
        arguments: {},
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'set_camera_preset',
        arguments: { preset: 'aerial-drone' },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'toggle_drawer',
        arguments: { target: 'drawer-99', open: true },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'set_lighting_mode',
        arguments: { mode: 'sunset' },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'recommend_within_budget',
        arguments: { maxBudget: -250 },
      }).success
    ).toBe(false);

    expect(
      validateToolCall({
        name: 'delete_database',
        arguments: {},
      }).success
    ).toBe(false);
  });

  it('exports OpenAI and Gemini structured tool definitions', () => {
    const openaiTools = getOpenAITools();
    expect(openaiTools).toHaveLength(5);
    expect(openaiTools[0].type).toBe('function');
    expect(openaiTools[0].function.parameters.properties.finish.enum).toEqual(FINISH_IDS);

    const geminiTools = getGeminiTools();
    expect(geminiTools).toHaveLength(1);
    expect(geminiTools[0].functionDeclarations).toHaveLength(5);
  });

  it('supports Roslin widths (30/36/48), product enum, and cabinet door targets (doorL/doorR)', () => {
    const res = validateToolCalls([
      {
        name: 'update_configuration',
        arguments: {
          product: 'roslin-series',
          width: '36',
          finish: 'deep-blue',
        },
      },
      {
        name: 'toggle_drawer',
        arguments: { target: 'doorL', open: true },
      },
      {
        name: 'toggle_drawer',
        arguments: { target: 'doorR', open: true },
      },
    ]);
    expect(res.errors).toEqual([]);
    expect(res.valid).toHaveLength(3);
  });
});

