/**
 * CLI module types.
 */

/**
 * Options for the build command.
 */
export interface BuildOptions {
  /**
   * Use specific fixture name.
   */
  fixture?: string;

  /**
   * Output directory for generated previews.
   * @default '.promptype/builds'
   */
  outdir: string;

  /**
   * Path to config file.
   * @default 'promptype.config.ts'
   */
  config?: string;

  /**
   * Include metadata header in generated files.
   * @default true
   */
  metadata?: boolean;

  /**
   * Remove stale preview files before generating.
   * @default true
   */
  clean?: boolean;
}

/**
 * Statistics from preview generation.
 */
export interface BuildStats {
  /**
   * Total number of preview files generated.
   */
  totalBuilds: number;

  /**
   * Total number of files with warnings (partial/placeholder).
   */
  totalWarnings: number;

  /**
   * Total number of previews that failed: a complete fixture that did not build, a fixture
   * with an invalid value, or a file that could not be written.
   */
  totalFailed: number;
}

/**
 * Status of a fixture.
 */
export type FixtureStatus = 'complete' | 'partial' | 'placeholder';

/**
 * Analysis result for a fixture.
 */
export interface FixtureAnalysis {
  /**
   * Status of the fixture.
   */
  status: FixtureStatus;

  /**
   * Human-readable status description (e.g., "complete - 4/4 required").
   */
  statusLabel: string;

  /**
   * Fields that are provided in the fixture.
   */
  provided: string[];

  /**
   * Fields that are missing from the fixture.
   */
  missing: string[];

  /**
   * Fields whose value in the fixture does not match the schema.
   */
  invalid: string[];

  /**
   * Fixture keys that are not in the schema.
   */
  unknown: string[];

  /**
   * All required fields in the schema.
   */
  requiredFields: string[];

  /**
   * All optional fields in the schema.
   */
  optionalFields: string[];
}
