/**
 * Preview generation utility.
 */

import { mkdir, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import type { Promptype } from 'promptype';
import type { BuildOptions, BuildStats, FixtureAnalysis } from '../../types.js';
import { analyzeFixtureStatus } from '../fixture-analyzer/index.js';
import { logger } from '../logger/index.js';
import { stripControlCharacters } from '../strip-control-characters/index.js';
import { generatePlaceholder } from '../placeholder-generator/index.js';
import { UserError } from '../user-error/index.js';
import type { BuildTarget, ZodObjectLike } from './preview-generator.types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasPlaceholder(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.includes('{{') && value.includes('}}');
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasPlaceholder(item));
  }

  if (isRecord(value)) {
    return Object.values(value).some((item) => hasPlaceholder(item));
  }

  return false;
}

/**
 * Fills the missing fields with placeholders.
 *
 * @returns The data, and the fields for which no value fits the schema
 */
function applyMissingPlaceholders(
  schema: ZodObjectLike,
  data: Record<string, unknown>,
  missingFields: string[],
): { data: Record<string, unknown>; unresolved: string[] } {
  const nextData: Record<string, unknown> = { ...data };
  const unresolved: string[] = [];

  for (const field of missingFields) {
    const placeholder = generatePlaceholder(field, schema.shape[field]);
    nextData[field] = placeholder.value;
    if (!placeholder.isValid) {
      unresolved.push(field);
    }
  }

  return { data: nextData, unresolved };
}

/** Placeholders can contain a `bigint`, which JSON does not support. */
function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'bigint' ? String(item) : item,
  );
}

function formatFallbackPreview(
  data: Record<string, unknown>,
  options: { title: string; reason: string },
): string {
  const lines = [`[Promptype] ${options.title}`, `Reason: ${options.reason}`];

  const placeholderEntries = Object.entries(data).filter(([, value]) => hasPlaceholder(value));
  if (placeholderEntries.length > 0) {
    lines.push('Placeholders:');
    for (const [key, value] of placeholderEntries) {
      lines.push(`- ${key}: ${toJson(value)}`);
    }
  }

  return stripControlCharacters(lines.join('\n'));
}

/**
 * Renders the prompt as text. With role groups, each message goes under a line with its role.
 */
function renderPrompt(
  composition: BuildTarget['composition'],
  data: Record<string, unknown>,
  context: Record<string, unknown>,
): string {
  const messages = composition.build(data, { context }).asMessages();
  const hasRoleGroups = composition.components.some((item) => 'components' in item);
  return messages
    .map(({ role, content }) => (hasRoleGroups ? `--- ${role} ---\n${content}` : content))
    .join('\n\n');
}

function isAccepted(schema: BuildTarget['composition']['schema'], data: unknown): boolean {
  try {
    return schema.safeParse(data).success;
  } catch {
    // A refinement or transform of the user can throw with a value it does not expect
    return false;
  }
}

/** Lists the fields of a schema for the header, and which ones the example has. */
function listFields(analysis: FixtureAnalysis, data: Record<string, unknown>): string[] {
  const required = analysis.requiredFields.map((field) =>
    analysis.provided.includes(field)
      ? `  ✓ ${field} (required)`
      : `  ✗ ${field} (required) → placeholder`,
  );
  const optional = analysis.optionalFields.map((field) =>
    data[field] !== undefined
      ? `  ✓ ${field} (optional)`
      : `  ○ ${field} (optional) → not provided`,
  );
  return [...required, ...optional];
}

function resolveFixturesToProcess(
  fixtures: Record<string, Record<string, unknown>> | undefined,
): Record<string, Record<string, unknown>> {
  const fixtureData = fixtures ?? {};
  return Object.keys(fixtureData).length === 0 ? { placeholder: {} } : fixtureData;
}

/**
 * Characters that file systems reject or read as path separators, plus invisible ones
 * (control, format, unpaired surrogates, line separators) that disguise a name.
 */
const UNSAFE_FILENAME_CHARACTERS = /[<>:"/\\|?*\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;

function getPreviewFilename(target: BuildTarget): string {
  return `${target.composition.id}_${target.name}.txt`;
}

/**
 * Lists every composition and fixture pair of the registry.
 *
 * @throws {UserError} When the registry is empty, a fixture is not an object, its name cannot be
 *   used in a file name, or two pairs share a file
 */
function collectBuildTargets(registry: Promptype): BuildTarget[] {
  const targets: BuildTarget[] = [];
  const targetsByFile = new Map<string, BuildTarget>();

  for (const { composition, fixtures, context } of registry.getCompositions()) {
    for (const [name, data] of Object.entries(resolveFixturesToProcess(fixtures))) {
      if (name.trim() === '' || UNSAFE_FILENAME_CHARACTERS.test(name)) {
        throw new UserError(
          `Invalid fixture name ${JSON.stringify(name)} in composition "${composition.id}".\n` +
            'Fixture names are used in file names: they cannot be empty or contain < > : " / \\ | ? * or invisible characters.',
        );
      }

      if (!isRecord(data)) {
        throw new UserError(
          `Fixture "${name}" of composition "${composition.id}" must be an object with the input fields.`,
        );
      }

      const target: BuildTarget = { composition, name, data, context };
      const filename = getPreviewFilename(target);
      // Some file systems ignore case and Unicode composition ("é" as one or two characters)
      const fileKey = filename.normalize('NFC').toLowerCase();
      const existing = targetsByFile.get(fileKey);
      if (existing) {
        throw new UserError(
          `Fixtures "${existing.composition.id}/${existing.name}" and "${composition.id}/${name}" ` +
            `write the same preview file: ${filename}\nRename one of the fixtures.`,
        );
      }

      targetsByFile.set(fileKey, target);
      targets.push(target);
    }
  }

  if (targets.length === 0) {
    throw new UserError('The registry has no compositions. Add one to the config file.');
  }

  return targets;
}

/**
 * Applies the composition and fixture filters.
 *
 * @throws {UserError} When a filter matches nothing
 */
function filterBuildTargets(
  targets: BuildTarget[],
  compositionId: string | undefined,
  fixtureName: string | undefined,
): BuildTarget[] {
  const compositionTargets =
    compositionId !== undefined
      ? targets.filter((target) => target.composition.id === compositionId)
      : targets;

  if (compositionId !== undefined && compositionTargets.length === 0) {
    const ids = [...new Set(targets.map((target) => target.composition.id))];
    throw new UserError(
      `Composition "${compositionId}" not found.\nAvailable compositions: ${ids.join(', ')}`,
    );
  }

  if (fixtureName === undefined) {
    return compositionTargets;
  }

  const fixtureTargets = compositionTargets.filter((target) => target.name === fixtureName);
  if (fixtureTargets.length === 0) {
    const names = [...new Set(compositionTargets.map((target) => target.name))];
    throw new UserError(
      `Fixture "${fixtureName}" not found${compositionId !== undefined ? ` in composition "${compositionId}"` : ''}.\n` +
        `Available fixtures: ${names.join(', ')}`,
    );
  }

  return fixtureTargets;
}

/**
 * Removes previews of the target compositions that no fixture generates anymore.
 *
 * Ids can contain `_`, so the prefix `a_` also matches files of `a_b`. `expectedFilenames`
 * covers the whole registry to keep the previews of compositions outside this build.
 */
async function cleanupStalePreviews(
  outPath: string,
  targetCompositionIds: Set<string>,
  expectedFilenames: Set<string>,
): Promise<void> {
  const files = await readdir(outPath, { withFileTypes: true });
  const staleFiles: string[] = [];

  for (const file of files) {
    if (!file.isFile() || !file.name.endsWith('.txt')) {
      continue;
    }

    const belongsToTargetComposition = Array.from(targetCompositionIds).some((compositionId) =>
      file.name.startsWith(`${compositionId}_`),
    );

    if (!belongsToTargetComposition || expectedFilenames.has(file.name)) {
      continue;
    }

    staleFiles.push(file.name);
  }

  await Promise.all(staleFiles.map(async (filename) => unlink(join(outPath, filename))));

  if (staleFiles.length > 0) {
    logger.info(
      `Removed ${staleFiles.length} stale preview${staleFiles.length === 1 ? '' : 's'} before build`,
    );
  }
}

/**
 * Generate preview files for compositions with fixture data.
 *
 * Creates .txt files in the output directory with:
 * - Optional metadata header (composition id, fixture name, status, input and context fields)
 * - Rendered prompt content
 *
 * @param registry - Promptype registry instance
 * @param options - Generation options
 * @returns Build statistics with totals, warnings and failures
 * @throws {UserError} When a filter matches nothing, a fixture name is invalid, two previews share a file
 *   or the output directory cannot be created
 *
 * @example
 * // Generate with metadata headers (default)
 * const stats = await generatePreviews(registry, { outdir: '.promptype/builds' });
 *
 * @example
 * // Generate clean files without metadata
 * const stats = await generatePreviews(registry, {
 *   outdir: '.promptype/builds',
 *   metadata: false
 * });
 */
export async function generatePreviews(
  registry: Promptype,
  options: BuildOptions & { compositionId?: string; fixtureName?: string },
): Promise<BuildStats> {
  const { outdir, compositionId, fixtureName, metadata = true, clean = true } = options;

  // Check names and filters before touching the output directory
  const registryTargets = collectBuildTargets(registry);
  const buildTargets = filterBuildTargets(registryTargets, compositionId, fixtureName);

  // Ensure output directory exists
  const outPath = resolve(process.cwd(), outdir);
  try {
    await mkdir(outPath, { recursive: true });
  } catch (error) {
    throw new UserError(
      `Cannot create the output directory: ${outPath}\n` +
        `Reason: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }

  // Stale cleanup is only safe on full fixture builds.
  if (clean && fixtureName === undefined) {
    const targetCompositionIds = new Set(buildTargets.map((target) => target.composition.id));
    const expectedFilenames = new Set(registryTargets.map(getPreviewFilename));
    await cleanupStalePreviews(outPath, targetCompositionIds, expectedFilenames);
  }

  let totalBuilds = 0;
  let totalWarnings = 0;
  let totalFailed = 0;

  for (const target of buildTargets) {
    const { composition, name, data } = target;

    // Analyze fixture completeness
    const analysis = analyzeFixtureStatus(composition.schema, data);

    const context = target.context ?? {};
    const contextAnalysis = analyzeFixtureStatus(composition.contextSchema, context);

    // Capture warning info for incomplete fixtures (logged after file generation).
    let fixtureWarningMessage: string | undefined;
    if (analysis.status === 'partial') {
      fixtureWarningMessage = `partial fixture (missing: ${analysis.missing.join(', ')})`;
    } else if (analysis.status === 'placeholder') {
      fixtureWarningMessage = 'placeholder fixture (no required inputs provided)';
    }
    const contextWarningMessage =
      contextAnalysis.missing.length > 0
        ? `missing context: ${contextAnalysis.missing.join(', ')} (add it to the registry entry)`
        : undefined;

    const sourceData = data;
    const { data: dataWithPlaceholders, unresolved } = applyMissingPlaceholders(
      composition.schema,
      sourceData,
      analysis.missing,
    );

    const contextWithPlaceholders = applyMissingPlaceholders(
      composition.contextSchema,
      context,
      contextAnalysis.missing,
    );

    let rendered: string;
    let buildFailed = false;

    try {
      rendered = renderPrompt(composition, dataWithPlaceholders, contextWithPlaceholders.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // A complete fixture must build, and the values an incomplete one has must be valid.
      // Otherwise the cause is a placeholder.
      const analyses = [analysis, contextAnalysis];
      buildFailed =
        analyses.every(({ status }) => status === 'complete') ||
        analyses.some(({ invalid }) => invalid.length > 0) ||
        // A rule between fields can reject a complete fixture, whatever the context has
        (analysis.status === 'complete' && !isAccepted(composition.schema, data));
      // Only the placeholders: fixture values can have circular references
      const placeholders = Object.fromEntries([
        ...analysis.missing.map((field) => [field, dataWithPlaceholders[field]]),
        ...contextAnalysis.missing.map((field) => [
          `context.${field}`,
          contextWithPlaceholders.data[field],
        ]),
      ]) as Record<string, unknown>;
      rendered = formatFallbackPreview(placeholders, {
        title: buildFailed
          ? 'Preview failed: the prompt could not be built.'
          : 'Preview generated with placeholder fallback.',
        reason: message,
      });

      if (buildFailed) {
        logger.error(`Failed to generate preview for ${composition.id}/${name}`, error);
      } else {
        logger.warn(
          `${composition.id}/${name}: using fallback preview, the prompt does not build with placeholders` +
            (unresolved.length > 0 ? ` (add to the fixture: ${unresolved.join(', ')})` : '') +
            (contextWithPlaceholders.unresolved.length > 0
              ? ` (add to the context: ${contextWithPlaceholders.unresolved.join(', ')})`
              : ''),
        );
      }
    }

    let content = rendered;

    // Add metadata header if enabled
    if (metadata) {
      const fieldsList = listFields(analysis, sourceData);
      const contextList = listFields(contextAnalysis, context);

      const header = [
        '---',
        `Composition ID: ${composition.id}`,
        `Fixture: ${name} (${analysis.statusLabel})`,
        ...(fieldsList.length > 0 ? ['Schema Fields:', ...fieldsList] : []),
        ...(contextList.length > 0 ? ['Context Fields:', ...contextList] : []),
        '---',
        '',
      ].join('\n');

      content = header + rendered;
    }

    try {
      // Write preview file
      const filename = getPreviewFilename(target);
      const filepath = join(outPath, filename);
      // Create a new file instead of writing through a symlink with the same name
      await rm(filepath, { force: true });
      await writeFile(filepath, content.endsWith('\n') ? content : `${content}\n`, {
        encoding: 'utf-8',
        flag: 'wx',
      });

      if (buildFailed) {
        totalFailed++;
        continue;
      }

      logger.success(`Generated: ${filename}`);
      if (fixtureWarningMessage) {
        logger.warnDetail(fixtureWarningMessage);
      }
      if (contextWarningMessage) {
        logger.warnDetail(contextWarningMessage);
      }
      if (fixtureWarningMessage || contextWarningMessage) {
        totalWarnings++;
      }
      if (analysis.unknown.length > 0) {
        logger.warnDetail(`fields not in the schema: ${analysis.unknown.join(', ')}`);
      }

      totalBuilds++;
    } catch (error) {
      logger.error(`Failed to generate preview for ${composition.id}/${name}`, error);
      // Continue with other fixtures even if one fails
      totalFailed++;
    }
  }

  return { totalBuilds, totalWarnings, totalFailed };
}
