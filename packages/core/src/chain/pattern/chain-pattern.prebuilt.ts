import { createChainPattern } from './chain-pattern.factory.js';

/**
 * Draft → Critique → Refine pattern.
 * Common iterative refinement workflow for content generation.
 *
 * @example
 * import { createPromptChain, DRAFT_CRITIQUE_REFINE_PATTERN } from 'promptype';
 *
 * const chain = createPromptChain({
 *   id: 'blog-post',
 *   pattern: DRAFT_CRITIQUE_REFINE_PATTERN,
 *   steps: [draftComposition, critiqueComposition, refineComposition],
 * });
 */
export const DRAFT_CRITIQUE_REFINE_PATTERN = createChainPattern({
  id: 'draft-critique-refine',
  description: 'Iterative content refinement through draft, critique, and refine steps',
  steps: [
    { id: 'draft', description: 'Initial content generation' },
    { id: 'critique', description: 'Critical evaluation of draft' },
    { id: 'refine', description: 'Final polished version based on critique' },
  ],
});

/**
 * ReAct pattern: Reasoning and Acting.
 * Thought → Action → Observation loop for agent workflows.
 *
 * @example
 * import { createPromptChain, CHAIN_REACT_PATTERN } from 'promptype';
 *
 * const agentChain = createPromptChain({
 *   id: 'agent-workflow',
 *   pattern: CHAIN_REACT_PATTERN,
 *   steps: [thoughtComposition, actionComposition, observationComposition],
 * });
 */
export const REACT_PATTERN = createChainPattern({
  id: 'react',
  description: 'Reasoning and Acting pattern with thought, action, and observation',
  steps: [
    { id: 'thought', description: 'Reasoning step - think about the problem' },
    { id: 'action', description: 'Action to take based on reasoning' },
    { id: 'observation', description: 'Observation of action result' },
  ],
});

/**
 * Chain of Density pattern.
 * Initial → Compress → Compress → ... (iterative compression/summarization).
 *
 * @example
 * import { createPromptChain, CHAIN_OF_DENSITY_PATTERN } from 'promptype';
 *
 * const summaryChain = createPromptChain({
 *   id: 'dense-summary',
 *   pattern: CHAIN_OF_DENSITY_PATTERN,
 *   steps: [initialComposition, compress1Composition, compress2Composition, compress3Composition, finalComposition],
 * });
 */
export const CHAIN_OF_DENSITY_PATTERN = createChainPattern({
  id: 'chain-of-density',
  description: 'Iterative summarization with increasing density',
  steps: [
    { id: 'initial', description: 'Initial verbose summary' },
    { id: 'compress-1', description: 'First compression pass' },
    { id: 'compress-2', description: 'Second compression pass' },
    { id: 'compress-3', description: 'Third compression pass' },
    { id: 'final', description: 'Final dense summary' },
  ],
});

/**
 * Research → Outline → Write → Edit pattern.
 * Complete content creation pipeline.
 *
 * @example
 * import { createPromptChain, RESEARCH_OUTLINE_WRITE_EDIT_PATTERN } from 'promptype';
 *
 * const contentChain = createPromptChain({
 *   id: 'article-creation',
 *   pattern: RESEARCH_OUTLINE_WRITE_EDIT_PATTERN,
 *   steps: [researchComposition, outlineComposition, writeComposition, editComposition],
 * });
 */
export const RESEARCH_OUTLINE_WRITE_EDIT_PATTERN = createChainPattern({
  id: 'research-outline-write-edit',
  description: 'Complete content creation pipeline from research to final edit',
  steps: [
    { id: 'research', description: 'Gather and analyze information' },
    { id: 'outline', description: 'Structure the content' },
    { id: 'write', description: 'Create initial draft' },
    { id: 'edit', description: 'Polish and refine' },
  ],
});

/**
 * Analysis → Hypothesis → Test → Conclusion pattern.
 * Scientific method workflow for problem-solving.
 *
 * @example
 * import { createPromptChain, ANALYSIS_HYPOTHESIS_TEST_PATTERN } from 'promptype';
 *
 * const scientificChain = createPromptChain({
 *   id: 'problem-solving',
 *   pattern: ANALYSIS_HYPOTHESIS_TEST_PATTERN,
 *   steps: [analysisComposition, hypothesisComposition, testComposition, conclusionComposition],
 * });
 */
export const ANALYSIS_HYPOTHESIS_TEST_PATTERN = createChainPattern({
  id: 'analysis-hypothesis-test',
  description: 'Scientific method approach to problem-solving',
  steps: [
    { id: 'analysis', description: 'Analyze the problem and gather data' },
    { id: 'hypothesis', description: 'Generate hypothesis' },
    { id: 'test', description: 'Test hypothesis' },
    { id: 'conclusion', description: 'Draw conclusions from test results' },
  ],
});

/**
 * Collection of prebuilt chain patterns for common multi-step workflows.
 *
 * These patterns define structural requirements (presence and order of steps)
 * for different types of multi-turn prompt chains.
 *
 * @property DRAFT_CRITIQUE_REFINE - Iterative content refinement workflow
 * @property REACT - Reasoning and Acting pattern for agent workflows
 * @property CHAIN_OF_DENSITY - Iterative summarization with increasing density
 * @property RESEARCH_OUTLINE_WRITE_EDIT - Complete content creation pipeline
 * @property ANALYSIS_HYPOTHESIS_TEST - Scientific method for problem-solving
 */
export const PREBUILT_CHAIN_PATTERNS = Object.freeze({
  DRAFT_CRITIQUE_REFINE: DRAFT_CRITIQUE_REFINE_PATTERN,
  REACT: REACT_PATTERN,
  CHAIN_OF_DENSITY: CHAIN_OF_DENSITY_PATTERN,
  RESEARCH_OUTLINE_WRITE_EDIT: RESEARCH_OUTLINE_WRITE_EDIT_PATTERN,
  ANALYSIS_HYPOTHESIS_TEST: ANALYSIS_HYPOTHESIS_TEST_PATTERN,
});

/**
 * Type helper for accessing prebuilt chain pattern names.
 *
 * @example
 * const patternName: PrebuiltChainPatternName = 'REACT';
 * const pattern = PREBUILT_CHAIN_PATTERNS[patternName];
 */
export type PrebuiltChainPatternName = keyof typeof PREBUILT_CHAIN_PATTERNS;
