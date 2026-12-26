import 'dotenv/config';
import { createHash } from 'crypto';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type { GoogleGenAI as GoogleGenAIClient } from '@google/genai';
import { APP_VERSION, type WordPressThemeBlueprint } from './src/types/theme';
import { DEFAULT_THEME_BLUEPRINT } from './src/utils/themePresets';
import {
  normalizeBlueprint,
  sanitizeChromeConfig,
  sanitizeColors,
  sanitizeDarkModeConfig,
  sanitizeEcosystemConfig,
  sanitizeLayoutStyle,
  sanitizePluginConfig,
} from './src/utils/sanitizers';
import { deriveDarkPaletteFromLight } from './src/utils/contrast';
import { validateReferenceImagePayload } from './src/utils/imageValidation';
import {
  buildCompactRefineContext,
  buildDynamicThemeSchema,
  buildRefinePatchSchema,
  createBoundedLruCache,
  getModelConfigForMode,
  mergeBlueprintPatch,
  sanitizeGenerationMode,
  type BlueprintPatch,
} from './src/utils/aiOptimization';
import {
  describeStreamingStage,
  extractCompletedTopLevelFields,
} from './src/utils/streamingParser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const cliPort = Number(parseCliArg('--port'));
const PORT =
  Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3000;
const HOST = parseCliArg('--host') || '0.0.0.0';

const generateCache = createBoundedLruCache<WordPressThemeBlueprint>(20, 15 * 60 * 1000);

let cachedGenAiCtor: (typeof import('@google/genai'))['GoogleGenAI'] | null = null;

async function getGeminiClient(): Promise<GoogleGenAIClient> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedGenAiCtor) {
    const mod = await import('@google/genai');
    cachedGenAiCtor = mod.GoogleGenAI;
  }
  return new cachedGenAiCtor({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function classifyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to generate themes with AI.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'The configured Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'AI generation quota reached temporarily. Wait a moment and retry, or check your quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: 'AI theme generation encountered an upstream error. Please try again.',
  };
}

const SYSTEM_INSTRUCTION = `Senior WordPress 6.7+ theme designer. Output strictly valid JSON matching the schema.
Rules:
1. Hex colors must satisfy WCAG AA >=4.5:1 (background/ink, surface/ink, primary/#FFFFFF).
2. Concise, authentic domain copy (no lorem ipsum): 4 navItems, 3 features, and 3 items/4 fields only for enabled schema sections.
3. Write 8-14 lines of clean customCss using --wp-* vars (no @import, no external URLs).`;

const REFINE_SYSTEM_INSTRUCTION = `WordPress theme editor. Return ONLY the JSON fields that change for the user's request—omit all unchanged fields. Keep WCAG AA >=4.5:1 contrast and clean --wp-* customCss (no @import or URLs).`;

function initSseResponse(res: express.Response): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

function writeSseEvent(res: express.Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function prepareGenerateInput(body: Record<string, unknown>) {
  const {
    brief,
    author,
    layoutStyle,
    plugins,
    ecosystem,
    chrome,
    darkMode,
    referenceImage,
    generationMode,
  } = body;

  if (typeof brief !== 'string' || brief.trim().length < 12) {
    return {
      ok: false as const,
      error:
        'Please provide a theme brief of at least 12 characters alongside your reference image or prompt.',
      status: 400,
    };
  }

  if (brief.length > 2000) {
    return {
      ok: false as const,
      error: 'Theme brief exceeds the 2,000-character limit. Please shorten your description.',
      status: 400,
    };
  }

  let validatedImage:
    | {
        mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
        base64Data: string;
        byteLength: number;
        influenceMode: 'full-direction' | 'palette-mood' | 'layout-match';
      }
    | undefined;

  if (referenceImage !== undefined && referenceImage !== null) {
    const check = validateReferenceImagePayload(referenceImage);
    if (!check.ok) {
      return { ok: false as const, error: check.error, status: 400 };
    }
    validatedImage = check.value;
  }

  const safePlugins = sanitizePluginConfig(
    plugins as Partial<WordPressThemeBlueprint['plugins']> | undefined,
    DEFAULT_THEME_BLUEPRINT.plugins,
  );
  const safeEcosystem = sanitizeEcosystemConfig(
    ecosystem as Partial<WordPressThemeBlueprint['ecosystem']> | undefined,
    DEFAULT_THEME_BLUEPRINT.ecosystem,
  );
  const safeChrome = sanitizeChromeConfig(
    chrome as Partial<WordPressThemeBlueprint['chrome']> | undefined,
    DEFAULT_THEME_BLUEPRINT.chrome,
  );
  const safeDarkMode = sanitizeDarkModeConfig(
    darkMode as Partial<WordPressThemeBlueprint['darkMode']> | undefined,
    DEFAULT_THEME_BLUEPRINT.darkMode,
    DEFAULT_THEME_BLUEPRINT.colors,
  );
  const preferredLayout = sanitizeLayoutStyle(
    layoutStyle as WordPressThemeBlueprint['layoutStyle'] | undefined,
    DEFAULT_THEME_BLUEPRINT.layoutStyle,
  );
  const mode = sanitizeGenerationMode(generationMode, 'fast');
  const { model, thinkingLevel } = getModelConfigForMode(mode);
  const resolvedAuthor =
    typeof author === 'string' && author.trim()
      ? author.trim()
      : DEFAULT_THEME_BLUEPRINT.author;

  const imageHash = validatedImage
    ? createHash('sha256').update(validatedImage.base64Data).digest('hex')
    : null;

  const cacheKey = createHash('sha256')
    .update(
      JSON.stringify({
        brief: brief.trim(),
        preferredLayout,
        mode,
        enabled: {
          ss: safePlugins.slideStudioPro.enabled,
          rp: true,
          ff: safePlugins.formaForge.enabled,
          wc: safeEcosystem.woocommerce.enabled,
          ld: safeEcosystem.learnDash.enabled,
        },
        image: validatedImage
          ? {
              hash: imageHash,
              mimeType: validatedImage.mimeType,
              influenceMode: validatedImage.influenceMode,
            }
          : null,
      }),
    )
    .digest('hex');

  const enabledSections: string[] = [];
  if (safePlugins.slideStudioPro.enabled) {
    enabledSections.push(
      `SlideStudio(${safePlugins.slideStudioPro.aspectRatio},${safePlugins.slideStudioPro.heroHeightMode})`,
    );
  }
  enabledSections.push('RecentPosts(3col,balanced):3 starter WordPress blog posts');
  if (safePlugins.formaForge.enabled) {
    enabledSections.push(
      `FormaForge(${safePlugins.formaForge.formStyle}):4 fields incl. 1 select+options & 1 textarea`,
    );
  }
  if (safeEcosystem.woocommerce.enabled) {
    enabledSections.push(`WooCommerce(${safeEcosystem.woocommerce.shopColumns}col):3 products`);
  }
  if (safeEcosystem.learnDash.enabled) {
    enabledSections.push(`LearnDash(${safeEcosystem.learnDash.courseColumns}col):3 courses`);
  }

  const imageDirective = validatedImage
    ? validatedImage.influenceMode === 'palette-mood'
      ? `\nImage(palette-mood): extract palette, luminance, accents & mood into WCAG AA tokens; keep layoutStyle "${preferredLayout}".`
      : validatedImage.influenceMode === 'layout-match'
        ? `\nImage(layout-match): match screenshot composition, closest layoutStyle, radius, typography mood & palette with WCAG AA contrast.`
        : `\nImage(full-direction): synthesize image palette, typography mood, radius & best layoutStyle with the brief.`
    : '';

  const prompt = `Brief: "${brief.trim()}"
Layout: ${preferredLayout}
Enabled: ${enabledSections.length > 0 ? enabledSections.join('; ') : 'Core theme only'}${imageDirective}`;

  const schema = buildDynamicThemeSchema(safePlugins, safeEcosystem);
  const multimodalInput = validatedImage
    ? [
        {
          type: 'image' as const,
          mime_type: validatedImage.mimeType,
          data: validatedImage.base64Data,
        },
        {
          type: 'text' as const,
          text: prompt,
        },
      ]
    : prompt;

  return {
    ok: true as const,
    safePlugins,
    safeEcosystem,
    safeChrome,
    safeDarkMode,
    mode,
    model,
    thinkingLevel,
    resolvedAuthor,
    cacheKey,
    schema,
    multimodalInput,
  } as const;
}

function finalizeGeneratedBlueprint(
  parsed: Partial<WordPressThemeBlueprint>,
  ctx: {
    resolvedAuthor: string;
    safeChrome: WordPressThemeBlueprint['chrome'];
    safeDarkMode: WordPressThemeBlueprint['darkMode'];
    safePlugins: WordPressThemeBlueprint['plugins'];
    safeEcosystem: WordPressThemeBlueprint['ecosystem'];
  },
): WordPressThemeBlueprint {
  const resolvedLightColors = sanitizeColors(parsed.colors, DEFAULT_THEME_BLUEPRINT.colors);
  const derivedDarkColors = deriveDarkPaletteFromLight(resolvedLightColors);
  const base: WordPressThemeBlueprint = {
    ...DEFAULT_THEME_BLUEPRINT,
    id: `theme-${Date.now()}`,
    author: ctx.resolvedAuthor,
    chrome: ctx.safeChrome,
    darkMode: {
      strategy: ctx.safeDarkMode.strategy,
      colors: derivedDarkColors,
    },
    plugins: ctx.safePlugins,
    ecosystem: ctx.safeEcosystem,
  };

  return normalizeBlueprint(
    {
      ...parsed,
      id: base.id,
      author: base.author,
      chrome: ctx.safeChrome,
      darkMode: {
        strategy: ctx.safeDarkMode.strategy,
        colors: derivedDarkColors,
      },
      plugins: ctx.safePlugins,
      ecosystem: ctx.safeEcosystem,
    },
    base,
  );
}

async function createServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version: APP_VERSION });
  });

  app.post('/api/themes/generate', express.json({ limit: '8mb' }), async (req, res) => {
    try {
      const prepared = prepareGenerateInput((req.body ?? {}) as Record<string, unknown>);
      if (!prepared.ok) {
        res.status(prepared.status).json({ error: prepared.error });
        return;
      }

      const cachedBlueprint = generateCache.get(prepared.cacheKey);
      if (cachedBlueprint) {
        res.json({
          blueprint: {
            ...cachedBlueprint,
            id: `theme-${Date.now()}`,
            author: prepared.resolvedAuthor,
            chrome: prepared.safeChrome,
            darkMode: {
              strategy: prepared.safeDarkMode.strategy,
              colors: deriveDarkPaletteFromLight(cachedBlueprint.colors),
            },
            plugins: prepared.safePlugins,
            ecosystem: prepared.safeEcosystem,
          },
          cached: true,
          mode: prepared.mode,
        });
        return;
      }

      const ai = await getGeminiClient();
      const interaction = await ai.interactions.create({
        model: prepared.model,
        input: prepared.multimodalInput,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: prepared.thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: prepared.schema,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<WordPressThemeBlueprint>;
      const normalized = finalizeGeneratedBlueprint(parsed, prepared);
      generateCache.set(prepared.cacheKey, normalized);
      res.json({ blueprint: normalized, cached: false, mode: prepared.mode });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.post('/api/themes/generate-stream', express.json({ limit: '8mb' }), async (req, res) => {
    const prepared = prepareGenerateInput((req.body ?? {}) as Record<string, unknown>);
    if (!prepared.ok) {
      res.status(prepared.status).json({ error: prepared.error });
      return;
    }

    initSseResponse(res);
    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      const cachedBlueprint = generateCache.get(prepared.cacheKey);
      if (cachedBlueprint) {
        writeSseEvent(res, 'done', {
          blueprint: {
            ...cachedBlueprint,
            id: `theme-${Date.now()}`,
            author: prepared.resolvedAuthor,
            chrome: prepared.safeChrome,
            darkMode: {
              strategy: prepared.safeDarkMode.strategy,
              colors: deriveDarkPaletteFromLight(cachedBlueprint.colors),
            },
            plugins: prepared.safePlugins,
            ecosystem: prepared.safeEcosystem,
          },
          cached: true,
          mode: prepared.mode,
        });
        res.end();
        return;
      }

      writeSseEvent(res, 'stage', {
        stageLabel: describeStreamingStage([], 'generate'),
        completedFields: [],
      });

      const ai = await getGeminiClient();
      const stream = await ai.interactions.create({
        model: prepared.model,
        input: prepared.multimodalInput,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: prepared.thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: prepared.schema,
        },
        stream: true,
        store: false,
      });

      let rawBuffer = '';
      const emittedKeys = new Set<string>();

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          rawBuffer += event.delta.text;
          const completed = extractCompletedTopLevelFields(rawBuffer);
          const newlyCompleted: Record<string, unknown> = {};
          let hasNew = false;

          for (const [k, v] of Object.entries(completed)) {
            if (!emittedKeys.has(k)) {
              emittedKeys.add(k);
              newlyCompleted[k] = v;
              hasNew = true;
            }
          }

          if (hasNew) {
            const completedFields = Array.from(emittedKeys);
            writeSseEvent(res, 'partial', {
              patch: newlyCompleted,
              completedFields,
              stageLabel: describeStreamingStage(completedFields, 'generate'),
            });
          }
        }
      }

      if (clientClosed) {
        if (!res.writableEnded) res.end();
        return;
      }

      const trimmed = rawBuffer.trim();
      if (!trimmed) {
        writeSseEvent(res, 'error', {
          error: 'The AI model returned an empty response. Please try again.',
        });
        res.end();
        return;
      }

      const parsed = JSON.parse(trimmed) as Partial<WordPressThemeBlueprint>;
      const normalized = finalizeGeneratedBlueprint(parsed, prepared);
      generateCache.set(prepared.cacheKey, normalized);
      writeSseEvent(res, 'done', { blueprint: normalized, cached: false, mode: prepared.mode });
      res.end();
    } catch (err) {
      if (!clientClosed) {
        const classified = classifyGeminiError(err);
        writeSseEvent(res, 'error', { error: classified.message });
      }
      if (!res.writableEnded) res.end();
    }
  });

  app.post('/api/themes/refine', express.json({ limit: '256kb' }), async (req, res) => {
    try {
      const { currentBlueprint, instruction, generationMode } = req.body ?? {};
      if (!currentBlueprint || typeof currentBlueprint !== 'object') {
        res.status(400).json({ error: 'A current theme blueprint is required to apply refinements.' });
        return;
      }
      if (typeof instruction !== 'string' || instruction.trim().length < 5) {
        res.status(400).json({
          error: 'Please enter a refinement instruction of at least 5 characters.',
        });
        return;
      }
      if (instruction.length > 1000) {
        res.status(400).json({ error: 'Refinement instruction must be under 1,000 characters.' });
        return;
      }

      const base = normalizeBlueprint(
        currentBlueprint as Partial<WordPressThemeBlueprint>,
        DEFAULT_THEME_BLUEPRINT,
      );

      const mode = sanitizeGenerationMode(generationMode, 'fast');
      const { model, thinkingLevel } = getModelConfigForMode(mode);
      const compactContext = buildCompactRefineContext(base);
      const ai = await getGeminiClient();

      const prompt = `Active:${compactContext}
Change:"${instruction.trim()}"
Return ONLY changed fields as JSON.`;

      const interaction = await ai.interactions.create({
        model,
        input: prompt,
        system_instruction: REFINE_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: buildRefinePatchSchema(),
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI model returned an empty refinement. Please try again.' });
        return;
      }

      const parsedPatch = JSON.parse(rawText) as BlueprintPatch;
      const updated = mergeBlueprintPatch(base, parsedPatch);

      res.json({ blueprint: updated, mode });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.post('/api/themes/refine-stream', express.json({ limit: '256kb' }), async (req, res) => {
    const { currentBlueprint, instruction, generationMode } = req.body ?? {};
    if (!currentBlueprint || typeof currentBlueprint !== 'object') {
      res.status(400).json({ error: 'A current theme blueprint is required to apply refinements.' });
      return;
    }
    if (typeof instruction !== 'string' || instruction.trim().length < 5) {
      res.status(400).json({
        error: 'Please enter a refinement instruction of at least 5 characters.',
      });
      return;
    }
    if (instruction.length > 1000) {
      res.status(400).json({ error: 'Refinement instruction must be under 1,000 characters.' });
      return;
    }

    initSseResponse(res);
    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      const base = normalizeBlueprint(
        currentBlueprint as Partial<WordPressThemeBlueprint>,
        DEFAULT_THEME_BLUEPRINT,
      );
      const mode = sanitizeGenerationMode(generationMode, 'fast');
      const { model, thinkingLevel } = getModelConfigForMode(mode);
      const compactContext = buildCompactRefineContext(base);
      const ai = await getGeminiClient();

      writeSseEvent(res, 'stage', {
        stageLabel: describeStreamingStage([], 'refine'),
        completedFields: [],
      });

      const prompt = `Active:${compactContext}
Change:"${instruction.trim()}"
Return ONLY changed fields as JSON.`;

      const stream = await ai.interactions.create({
        model,
        input: prompt,
        system_instruction: REFINE_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: buildRefinePatchSchema(),
        },
        stream: true,
        store: false,
      });

      let rawBuffer = '';
      const emittedKeys = new Set<string>();

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          rawBuffer += event.delta.text;
          const completed = extractCompletedTopLevelFields(rawBuffer);
          const newlyCompleted: Record<string, unknown> = {};
          let hasNew = false;

          for (const [k, v] of Object.entries(completed)) {
            if (!emittedKeys.has(k)) {
              emittedKeys.add(k);
              newlyCompleted[k] = v;
              hasNew = true;
            }
          }

          if (hasNew) {
            const completedFields = Array.from(emittedKeys);
            writeSseEvent(res, 'partial', {
              patch: newlyCompleted,
              completedFields,
              stageLabel: describeStreamingStage(completedFields, 'refine'),
            });
          }
        }
      }

      if (clientClosed) {
        if (!res.writableEnded) res.end();
        return;
      }

      const trimmed = rawBuffer.trim();
      if (!trimmed) {
        writeSseEvent(res, 'error', {
          error: 'The AI model returned an empty refinement. Please try again.',
        });
        res.end();
        return;
      }

      const parsedPatch = JSON.parse(trimmed) as BlueprintPatch;
      const updated = mergeBlueprintPatch(base, parsedPatch);
      writeSseEvent(res, 'done', { blueprint: updated, mode });
      res.end();
    } catch (err) {
      if (!clientClosed) {
        const classified = classifyGeminiError(err);
        writeSseEvent(res, 'error', { error: classified.message });
      }
      if (!res.writableEnded) res.end();
    }
  });

  app.post('/api/themes/audit-tips', express.json({ limit: '64kb' }), async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const themeName =
        typeof body.themeName === 'string' ? body.themeName.trim().slice(0, 120) : '';
      if (!themeName) {
        res.status(400).json({ error: 'A valid theme audit summary is required.' });
        return;
      }

      const strategy = body.strategy === 'child-theme' ? 'child-theme' : 'in-place';
      const version = typeof body.version === 'string' ? body.version.trim().slice(0, 32) : '1.0.0';
      const requiresAtLeast =
        typeof body.requiresAtLeast === 'string' ? body.requiresAtLeast.trim().slice(0, 32) : '';
      const requiresPhp =
        typeof body.requiresPhp === 'string' ? body.requiresPhp.trim().slice(0, 32) : '';
      const templateFiles = Array.isArray(body.templateFiles)
        ? body.templateFiles
            .filter((item): item is string => typeof item === 'string')
            .slice(0, 40)
            .map((item) => item.slice(0, 100))
        : [];
      const findings = Array.isArray(body.findings)
        ? body.findings.slice(0, 20).map((f) => {
            const rec = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
            return {
              category: typeof rec.category === 'string' ? rec.category.slice(0, 32) : 'review',
              title: typeof rec.title === 'string' ? rec.title.slice(0, 140) : '',
              filePath: typeof rec.filePath === 'string' ? rec.filePath.slice(0, 100) : '',
            };
          })
        : [];
      const rawChecks =
        body.checks && typeof body.checks === 'object' && !Array.isArray(body.checks)
          ? (body.checks as Record<string, unknown>)
          : {};
      const checks = {
        hasThemeJson: Boolean(rawChecks.hasThemeJson),
        themeJsonVersion:
          typeof rawChecks.themeJsonVersion === 'number' && Number.isFinite(rawChecks.themeJsonVersion)
            ? rawChecks.themeJsonVersion
            : null,
        hasWooCommerceSupport: Boolean(rawChecks.hasWooCommerceSupport),
        hasLearnDashSupport: Boolean(rawChecks.hasLearnDashSupport),
        hasPageBuilderSupport: Boolean(rawChecks.hasPageBuilderSupport),
        hasWpBodyOpen: Boolean(rawChecks.hasWpBodyOpen),
        hasFunctionsPhp: Boolean(rawChecks.hasFunctionsPhp),
      };

      const ai = await getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Audit summary for WordPress theme "${themeName}" (v${version}, strategy=${strategy}, requiresWP=${requiresAtLeast || 'unset'}, requiresPHP=${requiresPhp || 'unset'}).
Detected checks: ${JSON.stringify(checks)}
Sample template files: ${templateFiles.join(', ') || 'none'}
Static findings: ${JSON.stringify(findings)}
Provide 4 concise, high-value modernization tips tailored to this specific theme without breaking backward compatibility.`,
        system_instruction:
          'You are a senior WordPress 6.7+ core and PHP 8.1+ compatibility architect. Return concise, practical, non-destructive modernization tips covering WordPress 6.7+ standards, WooCommerce, LearnDash 3.0, Page Builders, accessibility, and PHP 8.1+ testing. Never suggest bypassing software licensing or DRM. Return strictly valid JSON matching the schema.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              tips: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                    area: { type: 'string' },
                    title: { type: 'string' },
                    recommendation: { type: 'string' },
                  },
                  required: ['priority', 'area', 'title', 'recommendation'],
                },
              },
            },
            required: ['tips'],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI model returned an empty audit summary.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { tips?: unknown[] };
      const tips = Array.isArray(parsed.tips)
        ? parsed.tips.slice(0, 6).map((item) => {
            const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            const rawPriority = rec.priority;
            const priority: 'high' | 'medium' | 'low' =
              rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low'
                ? rawPriority
                : 'medium';
            return {
              priority,
              area: typeof rec.area === 'string' ? rec.area.trim().slice(0, 48) : 'WordPress 6.7+',
              title: typeof rec.title === 'string' ? rec.title.trim().slice(0, 120) : 'Compatibility check',
              recommendation:
                typeof rec.recommendation === 'string' ? rec.recommendation.trim().slice(0, 420) : '',
            };
          })
        : [];

      res.json({ tips });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.use(
    (
      err: { type?: string; status?: number },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        res.status(413).json({
          error: 'Reference image payload is too large. Please upload an image under 4 MB.',
        });
        return;
      }
      next(err);
    },
  );

  const server = http.createServer(app);
  let viteServer: import('vite').ViteDevServer | null = null;

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const viteReady = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            port: PORT,
            hmr: disableHmr ? false : { server },
            ws: { server },
            watch: disableHmr ? null : undefined,
          },
          appType: 'spa',
        }),
      )
      .then((vite) => {
        viteServer = vite;
        return vite;
      });

    viteReady.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req, res, next) => {
      if (viteServer) {
        viteServer.middlewares(req, res, next);
        return;
      }
      viteReady
        .then((vite) => vite.middlewares(req, res, next))
        .catch((err) => next(err));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`PressForge Studio server running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      if (viteServer) {
        void viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start PressForge Studio server:', err);
  process.exit(1);
});
