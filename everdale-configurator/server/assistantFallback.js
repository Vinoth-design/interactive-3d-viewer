/**
 * Catalog-Aware Deterministic AI Design Concierge Fallback
 * Parses natural-language requests for dimensions, finishes, hardware, countertops,
 * mirrors, faucets, budgets, lighting modes, camera presets, and drawers into
 * strictly Zod-validated tool calls.
 */

import {
  CABINET_FINISHES,
  COUNTERTOP_FINISHES,
  DEFAULT_CONFIG,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  WIDTH_OPTIONS,
} from '../src/config/productConfig.js';
import { calculateQuote, normalizeConfig } from '../src/config/pricingEngine.js';
import { validateToolCalls } from '../src/config/aiToolSchema.js';

function getLatestUserText(messages = []) {
  if (!Array.isArray(messages)) return '';
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m && m.role === 'user' && typeof m.content === 'string') {
      return m.content.trim();
    }
  }
  return '';
}

function parseBudget(text) {
  const patterns = [
    /(?:under|below|max(?:imum)?|within|less\s+than|up\s+to|budget(?:\s+of)?|<=?)\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /\$\s*([\d,]+(?:\.\d{1,2})?)\s*(?:budget|max|limit|or\s+less)/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const val = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) return val;
    }
  }
  return null;
}

function parseWidth(text) {
  const explicitMatch = text.match(/\b(24|31|37|49|61)\s*(?:["″']|\s*-?\s*inch(?:es)?|\s*in\b)?/i);
  if (explicitMatch) {
    return explicitMatch[1];
  }
  if (/\b(?:double\s*(?:vanity|basin|sink)|two\s*basins?|60\s*(?:["″]|inch))\b/i.test(text)) {
    return '61';
  }
  if (/\b(?:48\s*(?:["″]|inch))\b/i.test(text)) return '49';
  if (/\b(?:36\s*(?:["″]|inch))\b/i.test(text)) return '37';
  if (/\b(?:30\s*(?:["″]|inch))\b/i.test(text)) return '31';
  if (/\b(?:25\s*(?:["″]|inch)|compact|small|powder\s*room|petite)\b/i.test(text)) {
    return '24';
  }
  return null;
}

function parseFinish(text) {
  if (/\b(?:navy|midnight(?:\s+blue)?|dark\s+blue|blue)\b/i.test(text)) {
    return 'midnight-blue';
  }
  if (/\b(?:evergreen(?:\s+fog)?|sage|forest\s+green|green)\b/i.test(text)) {
    return 'evergreen-fog';
  }
  if (/\b(?:matte\s+white|pure\s+white|crisp\s+white|white\s+(?:cabinet|vanity|finish))\b/i.test(text)) {
    return 'matte-white';
  }
  if (/\b(?:dove\s+gray|light\s+gray|gray\s+(?:cabinet|vanity)|grey)\b/i.test(text)) {
    return 'light-gray';
  }
  if (/\b(?:almond(?:\s+latte)?|latte|warm\s+beige|beige|oatmeal|taupe)\b/i.test(text)) {
    return 'warm-beige';
  }
  return null;
}

function parseHardware(text) {
  if (/\b(?:satin\s+gold|brushed\s+gold|gold\s+(?:hardware|pulls?|handles?|faucet))\b/i.test(text)) {
    return 'brushed-gold';
  }
  if (/\b(?:antique\s+brass|brass)\b/i.test(text)) {
    return 'antique-brass';
  }
  if (/\b(?:matte\s+black|black\s+(?:hardware|pulls?|handles?|faucet|trim))\b/i.test(text)) {
    return 'matte-black';
  }
  if (/\b(?:brushed\s+nickel|nickel|chrome|silver)\b/i.test(text)) {
    return 'brushed-nickel';
  }
  return null;
}

function parseCountertop(text) {
  if (/\b(?:carrara|marble)\b/i.test(text) && !/\bmarble\s+(?:wall|hex|floor)\b/i.test(text)) {
    return 'carrara-marble';
  }
  if (/\b(?:quartz|speckle)\b/i.test(text)) {
    return 'light-gray-quartz';
  }
  if (/\b(?:engineered\s+stone|solid\s+white\s+(?:top|countertop))\b/i.test(text)) {
    return 'white-engineered-stone';
  }
  return null;
}

function parseMirror(text) {
  if (/\b(?:no\s+mirror|without\s+(?:a\s+)?mirror|remove\s+mirror)\b/i.test(text)) {
    return 'none';
  }
  if (/\b(?:led|backlit|halo|defogger)\b/i.test(text)) {
    return 'led-backlit';
  }
  if (/\b(?:arch(?:ed)?)\b/i.test(text)) {
    return 'arched';
  }
  if (/\b(?:round|circular)\b/i.test(text)) {
    return 'round';
  }
  if (/\b(?:rectangl(?:e|ular)|wood(?:en)?\s+mirror)\b/i.test(text)) {
    return 'rectangle';
  }
  return null;
}

function parseFaucet(text) {
  if (/\b(?:no\s+faucet|without\s+(?:a\s+)?faucet|pre-?drilled\s+only|remove\s+faucet)\b/i.test(text)) {
    return 'none';
  }
  if (/\b(?:with\s+faucet|add\s+(?:a\s+)?faucet|include\s+faucet|centerset)\b/i.test(text)) {
    return 'centerset-4';
  }
  return null;
}

function parseBacksplash(text) {
  if (/\b(?:no\s+backsplash|without\s+backsplash|remove\s+backsplash)\b/i.test(text)) {
    return 'none';
  }
  if (/\b(?:with\s+backsplash|add\s+backsplash|include\s+backsplash)\b/i.test(text)) {
    return 'included';
  }
  return null;
}

function parseChannel(text) {
  if (/\b(?:semi-?custom|custom\s+order|tailored)\b/i.test(text)) {
    return 'semi-custom';
  }
  if (/\b(?:quick\s*ship)\b/i.test(text)) {
    return 'quickship';
  }
  if (/\b(?:in-?stock|ready\s+to\s+ship)\b/i.test(text)) {
    return 'in-stock';
  }
  return null;
}

function parseLighting(text) {
  const hasNight = /\b(?:night(?:\s*mode|\s*mood|\s*time|\s*lighting)?|evening(?:\s*luxury)?|moody|dim)\b/i.test(text);
  const hasDay = /\b(?:day(?:\s*mode|\s*light|\s*time|\s*lighting)?|morning(?:\s*sun)?|bright|studio(?:\s*clean)?)\b/i.test(text);
  const hasWarmBath = /\bwarm\s*bath\b/i.test(text);

  if (hasNight) {
    return {
      mode: 'night',
      preset: /\bwarm\s*bath\b/i.test(text) ? 'warm-bath' : 'evening',
    };
  }
  if (hasDay) {
    return {
      mode: 'day',
      preset: /\bstudio\b/i.test(text) ? 'studio' : 'daylight',
    };
  }
  if (hasWarmBath) {
    return { mode: 'night', preset: 'warm-bath' };
  }
  return null;
}

function parseCameraPreset(text) {
  if (/\b(?:basin|top\s*view|overhead|from\s+above|countertop\s+view|sink\s+view)\b/i.test(text)) {
    return 'top';
  }
  if (/\b(?:front\s*view|straight\s*on|face\s*on)\b/i.test(text)) {
    return 'front';
  }
  if (/\b(?:drawer\s*view|drawers\s*view|close\s*up\s+on\s+drawers|storage\s*view)\b/i.test(text)) {
    return 'drawers';
  }
  if (/\b(?:3\/4|three\s*quarter|overview|default\s*view|reset\s*(?:camera|view))\b/i.test(text)) {
    return 'threeQuarter';
  }
  return null;
}

function parseDrawerAction(text, activeWidth) {
  const mentionsDrawer = /\bdrawers?\b/i.test(text);
  if (!mentionsDrawer) return null;

  const isViewOnly = /\b(?:drawer\s*view|drawers\s*view|camera)\b/i.test(text) &&
    !/\b(?:open|close|shut|toggle|pull|slide|hide)\b/i.test(text);
  if (isViewOnly) return null;

  let open;
  if (/\b(?:open|pull|extend|show)\b/i.test(text)) open = true;
  else if (/\b(?:close|shut|retract|hide)\b/i.test(text)) open = false;

  if (open === undefined && !/\btoggle\b/i.test(text)) return null;

  let target = 'd1';
  if (/\ball\s+drawers\b/i.test(text) || (/\bdrawers\b/i.test(text) && !/\b(?:top|bottom|upper|lower|left|right)\b/i.test(text))) {
    target = 'all';
  } else if (activeWidth === '61') {
    const isRight = /\bright\b/i.test(text);
    const isBottom = /\b(?:bottom|lower|2)\b/i.test(text);
    if (isRight) target = isBottom ? 'R2' : 'R1';
    else target = isBottom ? 'L2' : 'L1';
  } else if (/\b(?:bottom|lower|second|tray|trays)\b/i.test(text)) {
    target = 'd2';
  } else {
    target = 'd1';
  }

  return open === undefined ? { target } : { target, open };
}

/**
 * Deterministically optimize a configuration to fit within maxBudget while preserving user preferences.
 */
export function solveWithinBudget({
  maxBudget,
  baseConfig,
  preferredWidth = null,
  preferredFinish = null,
  preferredHardware = null,
  preferredCountertop = null,
  preferredMirror = null,
  preferredFaucet = null,
}) {
  const base = normalizeConfig(baseConfig);
  const startWidth = preferredWidth || base.width;
  const finish = preferredFinish || base.finish;
  const hardware = preferredHardware || base.hardware;

  // Try widths from requested down to 24"
  const widthOrder = WIDTH_OPTIONS.map((w) => w.id);
  const startIdx = widthOrder.indexOf(startWidth);
  const candidateWidths =
    startIdx >= 0
      ? [startWidth, ...widthOrder.slice(0, startIdx).reverse()]
      : ['31', '24'];

  const mirrorPref = preferredMirror && preferredMirror !== 'none' ? preferredMirror : base.mirror !== 'none' ? base.mirror : 'round';
  const countertopPref = preferredCountertop || base.countertop;
  const faucetPref = preferredFaucet || 'centerset-4';

  const makeCandidatesForWidth = (w) => [
    // 1. Requested everything
    {
      ...base,
      width: w,
      finish,
      hardware,
      faucetFinish: hardware,
      countertop: countertopPref,
      faucet: faucetPref,
      mirror: preferredMirror || mirrorPref,
    },
    // 2. Standard countertop + faucet + mirror
    {
      ...base,
      width: w,
      finish,
      hardware,
      faucetFinish: hardware,
      countertop: 'white-engineered-stone',
      faucet: faucetPref,
      mirror: preferredMirror && preferredMirror !== 'none' ? preferredMirror : 'round',
    },
    // 3. Standard countertop + faucet + round mirror (most affordable mirror)
    {
      ...base,
      width: w,
      finish,
      hardware,
      faucetFinish: hardware,
      countertop: 'white-engineered-stone',
      faucet: 'centerset-4',
      mirror: 'round',
    },
    // 4. Standard countertop + faucet, no mirror
    {
      ...base,
      width: w,
      finish,
      hardware,
      faucetFinish: hardware,
      countertop: 'white-engineered-stone',
      faucet: 'centerset-4',
      mirror: 'none',
    },
    // 5. Vanity + finish + hardware only
    {
      ...base,
      width: w,
      finish,
      hardware,
      faucetFinish: hardware,
      countertop: 'white-engineered-stone',
      faucet: 'none',
      mirror: 'none',
    },
  ];

  // Pass 1: Fit subtotal <= maxBudget (strictest interpretation, works pre-rebate)
  for (const w of candidateWidths) {
    for (const candidate of makeCandidatesForWidth(w)) {
      const quote = calculateQuote(candidate);
      if (quote.subtotal <= maxBudget) {
        return { config: candidate, quote, basis: 'subtotal', steppedDownWidth: w !== startWidth };
      }
    }
  }

  // Pass 2: Fit afterRebate <= maxBudget (including 11% promotional savings)
  for (const w of candidateWidths) {
    for (const candidate of makeCandidatesForWidth(w)) {
      const quote = calculateQuote(candidate);
      if (quote.afterRebate <= maxBudget) {
        return { config: candidate, quote, basis: 'afterRebate', steppedDownWidth: w !== startWidth };
      }
    }
  }

  // Minimum possible configuration (24" base)
  const minConfig = {
    ...base,
    width: '24',
    finish: 'evergreen-fog',
    hardware: 'antique-brass',
    faucetFinish: 'antique-brass',
    countertop: 'white-engineered-stone',
    faucet: 'none',
    mirror: 'none',
  };
  return {
    config: minConfig,
    quote: calculateQuote(minConfig),
    basis: 'exceeded',
    steppedDownWidth: true,
  };
}

/**
 * Run deterministic catalog-aware design concierge fallback.
 * @param {{ messages: Array<{role: string, content: string}>, currentConfig?: object }} payload
 */
export function runAssistantFallback({ messages = [], currentConfig = {} } = {}) {
  const text = getLatestUserText(messages);
  const baseConfig = normalizeConfig(currentConfig);
  const rawToolCalls = [];
  const summaryNotes = [];

  const maxBudget = parseBudget(text);
  const width = parseWidth(text);
  const finish = parseFinish(text);
  const hardware = parseHardware(text);
  const countertop = parseCountertop(text);
  const mirror = parseMirror(text);
  const faucet = parseFaucet(text);
  const backsplash = parseBacksplash(text);
  const channel = parseChannel(text);
  const lighting = parseLighting(text);
  const cameraPreset = parseCameraPreset(text);
  const isSpaStyle = /\b(?:spa|zen|tranquil|serene|natural|organic)\b/i.test(text);

  let workingConfig = { ...baseConfig };

  if (maxBudget !== null) {
    const budgetArgs = { maxBudget };
    if (width) budgetArgs.preferredWidth = width;
    if (finish) budgetArgs.preferredFinish = finish;
    if (hardware) budgetArgs.preferredHardware = hardware;
    if (mirror) budgetArgs.includeMirror = mirror !== 'none';
    if (faucet) budgetArgs.includeFaucet = faucet !== 'none';
    if (channel) budgetArgs.channel = channel;

    rawToolCalls.push({
      name: 'recommend_within_budget',
      arguments: budgetArgs,
    });

    const solved = solveWithinBudget({
      maxBudget,
      baseConfig,
      preferredWidth: width,
      preferredFinish: finish,
      preferredHardware: hardware,
      preferredCountertop: countertop,
      preferredMirror: mirror,
      preferredFaucet: faucet,
    });

    if (solved.basis === 'exceeded') {
      summaryNotes.push(
        `The most compact Everdale 24" Vanity starts at $${solved.quote.subtotal.toFixed(2)} ($${solved.quote.afterRebate.toFixed(2)} after 11% savings), which is above a $${maxBudget.toLocaleString()} budget.`
      );
    } else {
      const patch = {};
      for (const key of [
        'width',
        'finish',
        'hardware',
        'faucetFinish',
        'countertop',
        'faucet',
        'mirror',
      ]) {
        if (solved.config[key] !== baseConfig[key] || key === 'width' || key === 'finish' || key === 'hardware') {
          patch[key] = solved.config[key];
        }
      }
      if (channel) patch.tab = channel;
      if (backsplash) patch.backsplash = backsplash;
      if (solved.config.mirror === 'round' || solved.config.mirror === 'arched') {
        patch.frame = solved.config.hardware;
      }

      rawToolCalls.push({
        name: 'update_configuration',
        arguments: patch,
      });
      workingConfig = normalizeConfig({ ...workingConfig, ...patch });

      const finishObj = CABINET_FINISHES.find((f) => f.id === workingConfig.finish);
      const hwObj = HARDWARE_FINISHES.find((h) => h.id === workingConfig.hardware);
      const mirObj = MIRROR_OPTIONS.find((m) => m.id === workingConfig.mirror);
      summaryNotes.push(
        `Configured a ${workingConfig.width}" ${finishObj?.name} vanity with ${hwObj?.name} hardware${mirObj && mirObj.id !== 'none' ? ` and ${mirObj.name} mirror` : ''} for $${solved.quote.subtotal.toFixed(2)} ($${solved.quote.afterRebate.toFixed(2)} after 11% savings), staying within your $${maxBudget.toLocaleString()} budget.`
      );
    }
  } else {
    const patch = {};
    if (width) patch.width = width;
    if (finish) patch.finish = finish;
    if (hardware) {
      patch.hardware = hardware;
      patch.faucetFinish = hardware;
    }
    if (countertop) patch.countertop = countertop;
    if (backsplash) patch.backsplash = backsplash;
    if (faucet) patch.faucet = faucet;
    if (mirror) {
      patch.mirror = mirror;
      if (mirror === 'round' || mirror === 'arched') {
        patch.frame = patch.hardware || baseConfig.hardware;
      } else if (mirror === 'rectangle') {
        patch.frame = 'match-vanity';
      }
    }
    if (channel) patch.tab = channel;

    // Curated spa styling if user asks for spa look without explicit finish/countertop/mirror
    if (isSpaStyle) {
      if (!patch.finish) patch.finish = 'evergreen-fog';
      if (!patch.countertop) patch.countertop = 'carrara-marble';
      if (!patch.mirror) patch.mirror = 'led-backlit';
      if (!patch.hardware) {
        patch.hardware = 'antique-brass';
        patch.faucetFinish = 'antique-brass';
      }
      if (!patch.wall) patch.wall = 'stone';
      if (!patch.floor) patch.floor = 'limestone';
    }

    if (lighting) {
      patch.lighting = lighting.preset;
    }

    if (Object.keys(patch).length > 0) {
      rawToolCalls.push({
        name: 'update_configuration',
        arguments: patch,
      });
      workingConfig = normalizeConfig({ ...workingConfig, ...patch });

      const finishObj = CABINET_FINISHES.find((f) => f.id === workingConfig.finish);
      const hwObj = HARDWARE_FINISHES.find((h) => h.id === workingConfig.hardware);
      const ctObj = COUNTERTOP_FINISHES.find((c) => c.id === workingConfig.countertop);
      summaryNotes.push(
        `Updated your specification to the ${workingConfig.width}" ${finishObj?.name} vanity with ${hwObj?.name} hardware and ${ctObj?.name} countertop.`
      );
    }
  }

  if (lighting) {
    rawToolCalls.push({
      name: 'set_lighting_mode',
      arguments: lighting,
    });
    workingConfig = normalizeConfig({ ...workingConfig, lighting: lighting.preset });
    summaryNotes.push(
      `Switched showroom lighting to ${lighting.mode === 'night' ? 'Night' : 'Day'} mode (${lighting.preset}).`
    );
  }

  if (cameraPreset) {
    rawToolCalls.push({
      name: 'set_camera_preset',
      arguments: { preset: cameraPreset },
    });
    summaryNotes.push(`Moved camera to the ${cameraPreset} view.`);
  }

  const drawerAction = parseDrawerAction(text, workingConfig.width);
  if (drawerAction) {
    rawToolCalls.push({
      name: 'toggle_drawer',
      arguments: drawerAction,
    });
    const verb =
      drawerAction.open === true
        ? 'Opened'
        : drawerAction.open === false
          ? 'Closed'
          : 'Toggled';
    summaryNotes.push(
      `${verb} ${drawerAction.target === 'all' ? 'all vanity drawers' : `drawer ${drawerAction.target}`}.`
    );
  }

  const { valid: toolCalls } = validateToolCalls(rawToolCalls);
  const quote = calculateQuote(workingConfig);

  if (summaryNotes.length === 0) {
    summaryNotes.push(
      `Your current ${workingConfig.width}" ${workingConfig.finish} configuration totals $${quote.subtotal.toFixed(2)} ($${quote.afterRebate.toFixed(2)} after 11% savings). Ask me to adjust width (24"–61"), finishes, hardware, mirrors, lighting, drawers, or recommend a setup within a target budget.`
    );
  }

  return {
    reply: summaryNotes.join(' '),
    toolCalls,
    suggestedConfig: workingConfig,
    quote,
    provider: 'fallback',
  };
}
