/**
 * Zod Validation Schemas & LLM Tool Definitions for Everdale AI Design Assistant
 * All enum values are derived directly from productConfig.js IDs.
 */

import { z } from 'zod';
import {
  ALL_VARIANTS,
  BACKSPLASH_OPTIONS,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  DEPTH_OPTIONS,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_FRAMES_METAL,
  MIRROR_FRAMES_WOOD,
  MIRROR_OPTIONS,
  PRODUCTS,
  SCENE_FLOOR_PRESETS,
  SCENE_LIGHTING_PRESETS,
  SCENE_WALL_PRESETS,
  WIDTH_OPTIONS,
} from './productConfig.js';

const toTuple = (arr) => /** @type {[string, ...string[]]} */ (arr);

export const PRODUCT_IDS = toTuple(
  PRODUCTS.filter((p) => p.status === 'published').map((p) => p.id)
);
export const CHANNEL_IDS = toTuple(CHANNELS.map((c) => c.id));
export const WIDTH_IDS = toTuple(WIDTH_OPTIONS.filter((w) => !w.disabled).map((w) => w.id));
export const ALL_WIDTH_IDS = toTuple(
  Array.from(new Set(ALL_VARIANTS.filter((w) => !w.disabled).map((w) => w.id)))
);
export const DEPTH_IDS = toTuple(DEPTH_OPTIONS.filter((d) => !d.disabled).map((d) => d.id));
export const FINISH_IDS = toTuple(CABINET_FINISHES.map((f) => f.id));
export const HARDWARE_IDS = toTuple(HARDWARE_FINISHES.map((h) => h.id));
export const COUNTERTOP_IDS = toTuple(COUNTERTOP_FINISHES.map((c) => c.id));
export const BACKSPLASH_IDS = toTuple(BACKSPLASH_OPTIONS.map((b) => b.id));
export const FAUCET_IDS = toTuple(FAUCET_OPTIONS.map((f) => f.id));
export const MIRROR_IDS = toTuple(MIRROR_OPTIONS.map((m) => m.id));
export const MIRROR_FRAME_IDS = toTuple(
  Array.from(
    new Set([
      ...MIRROR_FRAMES_WOOD.map((f) => f.id),
      ...MIRROR_FRAMES_METAL.map((f) => f.id),
    ])
  )
);
export const WALL_IDS = toTuple(SCENE_WALL_PRESETS.map((w) => w.id));
export const FLOOR_IDS = toTuple(SCENE_FLOOR_PRESETS.map((f) => f.id));
export const LIGHTING_PRESET_IDS = toTuple(SCENE_LIGHTING_PRESETS.map((l) => l.id));

export const CAMERA_PRESET_IDS = /** @type {const} */ ([
  'threeQuarter',
  'front',
  'top',
  'drawers',
]);

export const DRAWER_TARGET_IDS = /** @type {const} */ ([
  'd1',
  'd2',
  'L1',
  'L2',
  'R1',
  'R2',
  'doorL',
  'doorR',
  'all',
]);

export const LIGHTING_MODE_IDS = /** @type {const} */ (['day', 'night']);

export const UpdateConfigurationArgsSchema = z
  .object({
    product: z.enum(PRODUCT_IDS).optional(),
    tab: z.enum(CHANNEL_IDS).optional(),
    width: z.enum(ALL_WIDTH_IDS).optional(),
    depth: z.enum(DEPTH_IDS).optional(),
    finish: z.enum(FINISH_IDS).optional(),
    hardware: z.enum(HARDWARE_IDS).optional(),
    countertop: z.enum(COUNTERTOP_IDS).optional(),
    backsplash: z.enum(BACKSPLASH_IDS).optional(),
    faucet: z.enum(FAUCET_IDS).optional(),
    faucetFinish: z.enum(HARDWARE_IDS).optional(),
    mirror: z.enum(MIRROR_IDS).optional(),
    frame: z.enum(MIRROR_FRAME_IDS).optional(),
    wall: z.enum(WALL_IDS).optional(),
    floor: z.enum(FLOOR_IDS).optional(),
    lighting: z.enum(LIGHTING_PRESET_IDS).optional(),
    showDimensions: z.boolean().optional(),
    showTrays: z.boolean().optional(),
    showProps: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'update_configuration requires at least one configuration field',
  });

export const SetCameraPresetArgsSchema = z
  .object({
    preset: z.enum(CAMERA_PRESET_IDS),
  })
  .strict();

export const ToggleDrawerArgsSchema = z
  .object({
    target: z.enum(DRAWER_TARGET_IDS),
    open: z.boolean().optional(),
  })
  .strict();

export const SetLightingModeArgsSchema = z
  .object({
    mode: z.enum(LIGHTING_MODE_IDS),
    preset: z.enum(LIGHTING_PRESET_IDS).optional(),
  })
  .strict();

export const RecommendWithinBudgetArgsSchema = z
  .object({
    maxBudget: z.number().positive(),
    preferredWidth: z.enum(ALL_WIDTH_IDS).optional(),
    preferredFinish: z.enum(FINISH_IDS).optional(),
    preferredHardware: z.enum(HARDWARE_IDS).optional(),
    includeMirror: z.boolean().optional(),
    includeFaucet: z.boolean().optional(),
    channel: z.enum(CHANNEL_IDS).optional(),
  })
  .strict();

export const AssistantToolCallSchema = z.discriminatedUnion('name', [
  z.object({
    name: z.literal('update_configuration'),
    arguments: UpdateConfigurationArgsSchema,
  }),
  z.object({
    name: z.literal('set_camera_preset'),
    arguments: SetCameraPresetArgsSchema,
  }),
  z.object({
    name: z.literal('toggle_drawer'),
    arguments: ToggleDrawerArgsSchema,
  }),
  z.object({
    name: z.literal('set_lighting_mode'),
    arguments: SetLightingModeArgsSchema,
  }),
  z.object({
    name: z.literal('recommend_within_budget'),
    arguments: RecommendWithinBudgetArgsSchema,
  }),
]);

export const TOOL_NAMES = /** @type {const} */ ([
  'update_configuration',
  'set_camera_preset',
  'toggle_drawer',
  'set_lighting_mode',
  'recommend_within_budget',
]);

/**
 * Validate a single assistant tool call object { name, arguments }.
 */
export function validateToolCall(toolCall) {
  return AssistantToolCallSchema.safeParse(toolCall);
}

/**
 * Validate an array of tool calls, returning { valid, errors }.
 */
export function validateToolCalls(toolCalls) {
  if (!Array.isArray(toolCalls)) {
    return { valid: [], errors: ['toolCalls must be an array'] };
  }
  const valid = [];
  const errors = [];
  toolCalls.forEach((tc, index) => {
    const parsed = AssistantToolCallSchema.safeParse(tc);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      errors.push({
        index,
        name: tc?.name || 'unknown',
        issues: parsed.error.issues,
      });
    }
  });
  return { valid, errors };
}

/**
 * JSON-Schema tool definitions compatible with OpenAI Chat Completions & Gemini functionDeclarations.
 */
export const ASSISTANT_TOOL_DEFINITIONS = [
  {
    name: 'update_configuration',
    description:
      'Update one or more vanity configuration options (product, width, finish, hardware, countertop, backsplash, faucet, mirror, frame, room wall/floor, lighting preset, or dimension/tray/prop toggles).',
    parameters: {
      type: 'object',
      properties: {
        product: { type: 'string', enum: [...PRODUCT_IDS] },
        tab: { type: 'string', enum: [...CHANNEL_IDS] },
        width: { type: 'string', enum: [...ALL_WIDTH_IDS] },
        depth: { type: 'string', enum: [...DEPTH_IDS] },
        finish: { type: 'string', enum: [...FINISH_IDS] },
        hardware: { type: 'string', enum: [...HARDWARE_IDS] },
        countertop: { type: 'string', enum: [...COUNTERTOP_IDS] },
        backsplash: { type: 'string', enum: [...BACKSPLASH_IDS] },
        faucet: { type: 'string', enum: [...FAUCET_IDS] },
        faucetFinish: { type: 'string', enum: [...HARDWARE_IDS] },
        mirror: { type: 'string', enum: [...MIRROR_IDS] },
        frame: { type: 'string', enum: [...MIRROR_FRAME_IDS] },
        wall: { type: 'string', enum: [...WALL_IDS] },
        floor: { type: 'string', enum: [...FLOOR_IDS] },
        lighting: { type: 'string', enum: [...LIGHTING_PRESET_IDS] },
        showDimensions: { type: 'boolean' },
        showTrays: { type: 'boolean' },
        showProps: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'set_camera_preset',
    description: 'Move the 3D showroom camera to a specific viewing angle.',
    parameters: {
      type: 'object',
      properties: {
        preset: { type: 'string', enum: [...CAMERA_PRESET_IDS] },
      },
      required: ['preset'],
      additionalProperties: false,
    },
  },
  {
    name: 'toggle_drawer',
    description:
      'Open, close, or toggle vanity drawers or Roslin cabinet doors (d1/d2, L1/L2/R1/R2, doorL/doorR, or all).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: [...DRAWER_TARGET_IDS] },
        open: { type: 'boolean' },
      },
      required: ['target'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_lighting_mode',
    description:
      'Switch the showroom between day and night architectural lighting modes, optionally choosing a lighting preset.',
    parameters: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: [...LIGHTING_MODE_IDS] },
        preset: { type: 'string', enum: [...LIGHTING_PRESET_IDS] },
      },
      required: ['mode'],
      additionalProperties: false,
    },
  },
  {
    name: 'recommend_within_budget',
    description:
      'Compute a curated vanity configuration recommendation that respects a maximum budget.',
    parameters: {
      type: 'object',
      properties: {
        maxBudget: { type: 'number', description: 'Maximum budget in USD' },
        preferredWidth: { type: 'string', enum: [...ALL_WIDTH_IDS] },
        preferredFinish: { type: 'string', enum: [...FINISH_IDS] },
        preferredHardware: { type: 'string', enum: [...HARDWARE_IDS] },
        includeMirror: { type: 'boolean' },
        includeFaucet: { type: 'boolean' },
        channel: { type: 'string', enum: [...CHANNEL_IDS] },
      },
      required: ['maxBudget'],
      additionalProperties: false,
    },
  },
];

export function getOpenAITools() {
  return ASSISTANT_TOOL_DEFINITIONS.map((tool) => ({
    type: 'function',
    function: tool,
  }));
}

export function getGeminiTools() {
  return [
    {
      functionDeclarations: ASSISTANT_TOOL_DEFINITIONS,
    },
  ];
}
