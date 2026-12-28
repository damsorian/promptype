import { describe, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { createPromptComponent } from '../component/component.factory.js';
import { createPromptComposition } from './composition.factory.js';
import type { ComposableComponent, PromptComposition, RoleGroup } from './composition.types.js';
import type { UniversalPromptInstance } from '../utils/core.types.js';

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

  it('should type a field shared by two components once', () => {
    const role = z.string();
    const composition = createPromptComposition({
      id: 'shared',
      components: [
        createPromptComponent({ key: 'a', schema: z.object({ role }), template: '{{role}}' }),
        createPromptComponent({ key: 'b', schema: z.object({ role }), template: '{{role}}' }),
      ],
    });

    expectTypeOf(composition.build).parameter(0).toEqualTypeOf<{ role: string }>();
  });

  it('should type render() with the input of the schema', () => {
    const component = createPromptComponent({
      key: 'note',
      schema: z.object({
        task: z.string(),
        note: z.string().default('none'),
        n: z.coerce.number(),
      }),
      template: '{{task}} {{note}} {{n}}',
    });

    expectTypeOf(component.render).toBeCallableWith({ task: 'x', n: '5' });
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

  describe('role groups', () => {
    const composition = createPromptComposition({
      id: 'grouped',
      components: [
        staticComponent,
        { role: 'system', components: [roleComponent] },
        { role: 'user', components: [taskComponent] },
      ],
    });

    it('should infer the build input through the groups', () => {
      expectTypeOf(composition.build).parameter(0).toEqualTypeOf<{
        role: string;
        task: string;
        priority?: number | undefined;
      }>();
    });

    it('should require one of the roles of the composition in asString()', () => {
      expectTypeOf(composition.build)
        .returns.toHaveProperty('asString')
        .parameters.toEqualTypeOf<[role: 'system' | 'user']>();
    });

    it('should count components outside the groups as system', () => {
      const loose = createPromptComposition({
        id: 'loose-system',
        components: [roleComponent, { role: 'user', components: [taskComponent] }],
      });
      expectTypeOf(loose.build)
        .returns.toHaveProperty('asString')
        .parameters.toEqualTypeOf<[role: 'system' | 'user']>();
    });

    it('should take no role in asString() without groups', () => {
      const plain = createPromptComposition({ id: 'plain', components: [roleComponent] });
      expectTypeOf(plain.build).returns.toHaveProperty('asString').parameters.toEqualTypeOf<[]>();
    });

    it('should reject an unknown role', () => {
      createPromptComposition({
        id: 'valid-role',
        components: [{ role: 'assistant', components: [roleComponent] }],
      });
      expectTypeOf<{
        role: 'developer';
        components: [];
      }>().not.toExtend<RoleGroup>();
    });

    it('should fall back to any record when the components of a group are not a tuple', () => {
      const components: ComposableComponent[] = [roleComponent];
      const loose = createPromptComposition({
        id: 'loose-group',
        components: [{ role: 'user', components }, taskComponent],
      });

      expectTypeOf(loose.build).parameter(0).toEqualTypeOf<Record<string, unknown>>();
    });

    it('should fit into a list of PromptComposition and a UniversalPromptInstance', () => {
      expectTypeOf(composition).toExtend<PromptComposition>();
      expectTypeOf<ReturnType<typeof composition.build>>().toExtend<UniversalPromptInstance>();
    });
  });
});
