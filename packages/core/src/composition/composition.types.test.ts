import { describe, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { createPromptComponent } from '../component/component.factory.js';
import { createPromptComposition } from './composition.factory.js';
import type { ComposableComponent, PromptComposition } from './composition.types.js';

const roleComponent = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
});

const taskComponent = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string(), priority: z.number().optional() }),
  template: 'Task: {{task}}',
});

const staticComponent = createPromptComponent({
  key: 'notice',
  template: 'Answer in English.',
});

describe('composition build input types', () => {
  it('should infer the build input from the component schemas', () => {
    const composition = createPromptComposition({
      id: 'typed',
      components: [roleComponent, taskComponent, staticComponent],
    });

    expectTypeOf(composition.build).parameter(0).toEqualTypeOf<{
      role: string;
      task: string;
      priority?: number | undefined;
    }>();
  });

  it('should reject missing and mistyped fields at compile time', () => {
    const composition = createPromptComposition({
      id: 'typed',
      components: [roleComponent, taskComponent],
    });
    expectTypeOf(composition.build).toBeCallableWith({ role: 'doctor', task: 'review' });
    // @ts-expect-error task is required
    expectTypeOf(composition.build).toBeCallableWith({ role: 'doctor' });
    // @ts-expect-error role must be a string
    expectTypeOf(composition.build).toBeCallableWith({ role: 1, task: 'review' });
  });

  it('should let a later component replace a repeated key, like the runtime merge', () => {
    const numericRole = createPromptComponent({
      key: 'level',
      schema: z.object({ role: z.number() }),
      template: 'Level {{role}}',
    });
    const composition = createPromptComposition({
      id: 'collision',
      components: [roleComponent, numericRole],
    });

    expectTypeOf(composition.build).parameter(0).toEqualTypeOf<{ role: number }>();
  });

  it('should type the input from augmentSchema, using its input type', () => {
    const composition = createPromptComposition({
      id: 'augmented',
      components: [roleComponent],
      augmentSchema: (schema) => schema.extend({ locale: z.enum(['en', 'es']).default('en') }),
    });

    expectTypeOf(composition.build).parameter(0).toEqualTypeOf<{
      role: string;
      locale?: 'en' | 'es' | undefined;
    }>();
  });

  it('should fall back to any record when components are not a tuple', () => {
    const components: ComposableComponent[] = [roleComponent, taskComponent];
    const composition = createPromptComposition({ id: 'loose', components });

    expectTypeOf(composition.build).parameter(0).toEqualTypeOf<Record<string, unknown>>();
  });

  it('should fit typed compositions into a list of PromptComposition', () => {
    const composition = createPromptComposition({
      id: 'typed',
      components: [roleComponent],
    });

    expectTypeOf(composition).toExtend<PromptComposition>();
    expectTypeOf<PromptComposition['build']>().parameter(0).toBeUnknown();
  });
});
