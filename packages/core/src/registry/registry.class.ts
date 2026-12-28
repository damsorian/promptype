import { assertKnownOptions } from '../utils/errors/index.js';
import type { PromptComposition } from '../composition/composition.types.js';
import { PromptypeConfig, CompositionEntry, CompositionInput } from './registry.types.js';

/**
 * Options accepted by the {@link Promptype} constructor and by each composition entry.
 * `satisfies` keeps these lists in sync with the registry types.
 * @internal
 */
const REGISTRY_OPTIONS = {
  compositions: true,
} as const satisfies Record<keyof PromptypeConfig, true>;

const COMPOSITION_ENTRY_OPTIONS = {
  composition: true,
  fixtures: true,
  context: true,
} as const satisfies Record<keyof CompositionEntry, true>;

/**
 * Central registry for prompt compositions and their fixture data.
 *
 * Promptype centralizes all compositions and fixtures in your project:
 * - Unified access to all registered compositions
 * - Fixture data for CLI preview generation
 * - Single source of truth for your prompt catalog
 * - Integration point for tooling (CLI, documentation generators, etc.)
 *
 * **Note on fixtures:** Fixtures are mock/test data used exclusively by developer tooling.
 * They are not used in production code. In production, always pass real data to `composition.build(data)`.
 *
 * @example
 * // Create compositions (no fixtures in composition)
 * const medicalDiagnosis = createPromptComposition({
 *   id: 'medical-diagnosis',
 *   components: [roleComp, taskComp]
 * });
 *
 * const codeReview = createPromptComposition({
 *   id: 'code-review',
 *   components: [systemComp, instructionsComp]
 * });
 *
 * // Register with fixtures in registry
 * export default new Promptype({
 *   compositions: [
 *     {
 *       composition: medicalDiagnosis,
 *       fixtures: {
 *         basic: { role: 'doctor', task: 'diagnose symptoms' },
 *         icu: { role: 'intensivist', task: 'stabilize patient' }
 *       }
 *     },
 *     {
 *       composition: codeReview,
 *       fixtures: {
 *         security: { language: 'typescript', focus: 'security' }
 *       }
 *     }
 *   ]
 * });
 *
 * @example
 * // CLI usage
 * const registry = await import('./promptype.config.js');
 * for (const entry of registry.default.getCompositions()) {
 *   const fixtureCount = Object.keys(entry.fixtures ?? {}).length;
 *   console.log(`${entry.composition.id}: ${fixtureCount} fixtures`);
 * }
 */
export class Promptype {
  /**
   * Internal array of compositions with their fixtures.
   * @private
   */
  private readonly _compositions: CompositionEntry[];

  /**
   * Creates a new Promptype registry instance.
   *
   * Accepts compositions in two formats:
   * - **Direct**: `PromptComposition` (no fixtures)
   * - **Object**: `CompositionEntry` (with optional fixtures)
   *
   * Both formats can be mixed. Validates that all composition IDs are unique.
   *
   * @param config - Registry configuration with compositions
   * @throws {Error} When duplicate composition IDs are found
   * @throws {Error} When the config or a composition entry has an unknown option
   * @throws {Error} When an entry is neither a composition nor `{ composition, fixtures }`
   *
   * @example
   * // Direct format
   * const registry = new Promptype({
   *   compositions: [comp1, comp2, comp3]
   * });
   *
   * @example
   * // Mixed format
   * const registry = new Promptype({
   *   compositions: [
   *     comp1,  // direct
   *     { composition: comp2, fixtures: { test: {...} } },
   *     comp3   // direct
   *   ]
   * });
   */
  constructor(config: PromptypeConfig) {
    assertKnownOptions(config, REGISTRY_OPTIONS, 'registry config');
    if (!Array.isArray(config.compositions)) {
      throw new Error('[Promptype] Registry config needs a "compositions" array.');
    }
    const normalizedEntries = this.normalizeEntries(config.compositions);
    this.validateUniqueIds(normalizedEntries);
    this._compositions = normalizedEntries;
  }

  /**
   * Get all compositions with their fixture data.
   *
   * Returns a new array with all the composition entries, each containing
   * a composition and its associated fixture data.
   *
   * Primary method used by CLI for preview generation.
   * In production code, simply ignore the `fixtures` property.
   *
   * @returns Array of all registered compositions with optional fixtures
   *
   * @example
   * // CLI preview generation
   * for (const entry of registry.getCompositions()) {
   *   console.log(`Generating previews for ${entry.composition.id}...`);
   *
   *   const fixtures = entry.fixtures ?? {};
   *   for (const [fixtureName, fixtureData] of Object.entries(fixtures)) {
   *     const preview = entry.composition.build(fixtureData);
   *     // Write preview to file
   *   }
   * }
   *
   * @example
   * // Production usage - just use compositions
   * const compositions = registry.getCompositions();
   * for (const entry of compositions) {
   *   // Use entry.composition, ignore entry.fixtures
   *   console.log(entry.composition.id);
   * }
   */
  getCompositions(): CompositionEntry[] {
    return [...this._compositions];
  }

  /**
   * Get a specific composition by ID.
   *
   * Returns the composition entry (composition + optional fixtures) if found,
   * or `undefined` if no composition with the given ID exists.
   *
   * @param id - The unique identifier of the composition to retrieve
   * @returns The composition entry if found, or `undefined`
   *
   * @example
   * // Retrieve composition with fixtures
   * const entry = registry.getComposition('medical-diagnosis');
   * if (entry) {
   *   const { composition, fixtures } = entry;
   *   console.log(`${composition.id} has ${Object.keys(fixtures ?? {}).length} fixtures`);
   * }
   *
   * @example
   * // Production usage - use the composition
   * const entry = registry.getComposition('medical-diagnosis');
   * if (entry) {
   *   const prompt = entry.composition.build({ role: 'doctor', task: 'diagnose' });
   *   console.log(prompt.asMessages());
   * }
   *
   * @example
   * // Handle missing composition
   * const entry = registry.getComposition('non-existent');
   * if (!entry) {
   *   console.error('Composition not found');
   * }
   */
  getComposition(id: string): CompositionEntry | undefined {
    return this._compositions.find((entry) => entry.composition.id === id);
  }

  /**
   * Type guard for objects made by `createPromptComposition`.
   *
   * @private
   */
  private isComposition(input: unknown): input is PromptComposition {
    return (
      typeof input === 'object' &&
      input !== null &&
      'id' in input &&
      'schema' in input &&
      'contextSchema' in input &&
      input.contextSchema !== undefined &&
      'build' in input &&
      typeof input.build === 'function'
    );
  }

  /**
   * Type guard to distinguish between CompositionEntry and PromptComposition.
   *
   * @param input - The input to check
   * @returns True if input is an object with a valid `composition`
   *
   * @private
   */
  private isCompositionEntry(input: unknown): input is CompositionEntry {
    return (
      typeof input === 'object' &&
      input !== null &&
      'composition' in input &&
      this.isComposition(input.composition)
    );
  }

  /**
   * Normalizes composition inputs to CompositionEntry format.
   *
   * Accepts:
   * - PromptComposition: Wraps in `{ composition, fixtures: undefined }`
   * - CompositionEntry: Returned as is
   *
   * @param inputs - Array of compositions in any accepted format
   * @returns Normalized array of CompositionEntry objects
   *
   * @private
   */
  private normalizeEntries(inputs: CompositionInput[]): CompositionEntry[] {
    return inputs.map((input, index) => {
      if (this.isComposition(input)) {
        return { composition: input, fixtures: undefined };
      }

      if (!this.isCompositionEntry(input)) {
        throw new Error(
          `[Promptype] Registry entry ${String(index)} is not valid.\n` +
            `> Pass a composition or { composition, fixtures }, with a composition made by createPromptComposition() of this version of promptype.`,
        );
      }

      assertKnownOptions(
        input,
        COMPOSITION_ENTRY_OPTIONS,
        `registry entry "${input.composition.id}"`,
      );

      const fixtures: unknown = input.fixtures;
      if (
        fixtures !== undefined &&
        (typeof fixtures !== 'object' || fixtures === null || Array.isArray(fixtures))
      ) {
        throw new Error(
          `[Promptype] Fixtures of registry entry "${input.composition.id}" must be an object with fixture names as keys.`,
        );
      }

      const context: unknown = input.context;
      if (
        context !== undefined &&
        (typeof context !== 'object' || context === null || Array.isArray(context))
      ) {
        throw new Error(
          `[Promptype] Context of registry entry "${input.composition.id}" must be an object.`,
        );
      }
      return input;
    });
  }

  /**
   * Validates that all composition IDs are unique within the registry.
   *
   * @param entries - Array of composition entries to validate
   * @throws {Error} When duplicate composition IDs are found
   *
   * @private
   */
  private validateUniqueIds(entries: CompositionEntry[]): void {
    const ids = entries.map((entry) => entry.composition.id);
    const uniqueIds = new Set(ids);

    if (ids.length !== uniqueIds.size) {
      const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
      throw new Error(
        `[Promptype] Registry contains duplicate composition IDs.\n` +
          `> Duplicate IDs: ${[...new Set(duplicates)].join(', ')}\n` +
          `> All composition IDs must be unique within the registry.`,
      );
    }
  }
}
