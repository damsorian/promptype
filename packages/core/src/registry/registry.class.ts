import { assertKnownOptions } from '../utils/errors/index.js';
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
    const normalizedEntries = this.normalizeEntries(config.compositions);
    this.validateUniqueIds(normalizedEntries);
    this._compositions = normalizedEntries;
  }

  /**
   * Get all compositions with their fixture data.
   *
   * Returns the complete array of composition entries, each containing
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
    return this._compositions;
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
   *   console.log(prompt.asString());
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
   * Type guard to distinguish between CompositionEntry and PromptComposition.
   *
   * @param input - The input to check
   * @returns True if input is CompositionEntry, false if PromptComposition
   *
   * @private
   */
  private isCompositionEntry(input: CompositionInput): input is CompositionEntry {
    return 'composition' in input && typeof input === 'object';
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
    return inputs.map((input) => {
      if (!this.isCompositionEntry(input)) {
        return { composition: input, fixtures: undefined };
      }

      assertKnownOptions(
        input,
        COMPOSITION_ENTRY_OPTIONS,
        `registry entry "${input.composition.id}"`,
      );
      // Kept by reference: entries come from trusted config and are not mutated here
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
