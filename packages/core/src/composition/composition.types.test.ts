import { describe, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { createPromptComponent } from '../component/component.factory.js';
import type { PromptComponent, TemplateFunction } from '../component/component.types.js';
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

    expectTypeOf(composition.build)
      .parameter(0)
      .toEqualTypeOf<Record<string, unknown> | undefined>();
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

      expectTypeOf(loose.build).parameter(0).toEqualTypeOf<Record<string, unknown> | undefined>();
    });

    it('should fit into a list of PromptComposition and a UniversalPromptInstance', () => {
      expectTypeOf(composition).toExtend<PromptComposition>();
      expectTypeOf<ReturnType<typeof composition.build>>().toExtend<UniversalPromptInstance>();
    });
  });

  describe('optional input', () => {
    const noteComponent = createPromptComponent({
      key: 'note',
      schema: z.object({ note: z.string().optional() }),
      template: ({ input }) => input.note ?? '',
    });

    it('should make the input optional when no field is required', () => {
      expectTypeOf(staticComponent.render).toBeCallableWith();
      expectTypeOf(noteComponent.render).toBeCallableWith();
      const composition = createPromptComposition({
        id: 'optional',
        components: [staticComponent, { role: 'user', components: [noteComponent] }],
      });
      expectTypeOf(composition.build).toBeCallableWith();
      expectTypeOf(composition.build).toBeCallableWith({ note: 'x' });
    });

    it('should fit any component into a list, and any composition into a wider type', () => {
      expectTypeOf(staticComponent).toExtend<ComposableComponent>();
      expectTypeOf(roleComponent).toExtend<ComposableComponent>();
      const plain = createPromptComposition({ id: 'plain', components: [staticComponent] });
      expectTypeOf(plain).toExtend<PromptComposition<Record<string, unknown>>>();
    });

    it('should keep the input required when a field is required', () => {
      const required = createPromptComposition({ id: 'required', components: [roleComponent] });

      // @ts-expect-error role is required
      expectTypeOf(roleComponent.render).toBeCallableWith();
      // @ts-expect-error role is required
      expectTypeOf(required.build).toBeCallableWith();
    });
  });

  describe('context', () => {
    const language = z.enum(['English', 'Spanish']);
    const languageComponent = createPromptComponent({
      key: 'language',
      contextSchema: z.object({ language, tone: z.string().default('neutral') }),
      template: ({ context }) => {
        expectTypeOf(context).toEqualTypeOf<{ language: 'English' | 'Spanish'; tone: string }>();
        return context.language;
      },
    });
    const composition = createPromptComposition({
      id: 'context',
      components: [
        { role: 'system', components: [languageComponent] },
        { role: 'user', components: [taskComponent] },
      ],
    });

    it('should require and check the fields of contextSchema', () => {
      expectTypeOf(languageComponent.render).toBeCallableWith({}, { language: 'Spanish' });
      // @ts-expect-error the context is required
      expectTypeOf(languageComponent.render).toBeCallableWith({});

      const { build } = composition;
      expectTypeOf(build).toBeCallableWith({ task: 'x' }, { context: { language: 'Spanish' } });
      // @ts-expect-error the context is required
      expectTypeOf(build).toBeCallableWith({ task: 'x' });
      // @ts-expect-error language is required
      expectTypeOf(build).toBeCallableWith({ task: 'x' }, { context: {} });
      // @ts-expect-error French is not an option
      expectTypeOf(build).toBeCallableWith({ task: 'x' }, { context: { language: 'French' } });
    });

    it('should allow other context fields, for other compositions', () => {
      interface RequestContext {
        language: 'English' | 'Spanish';
        plan: string;
      }
      const context: RequestContext = { language: 'Spanish', plan: 'free' };
      const plain = createPromptComposition({ id: 'plain', components: [staticComponent] });
      const optional = createPromptComposition({
        id: 'optional-context',
        components: [
          createPromptComponent({
            key: 'tone',
            contextSchema: z.object({ tone: z.string().optional() }),
            template: ({ context: { tone } }) => tone ?? '',
          }),
        ],
      });

      expectTypeOf(composition.build).toBeCallableWith({ task: 'x' }, { context });
      expectTypeOf(plain.build).toBeCallableWith({}, { context });
      expectTypeOf(optional.build).toBeCallableWith({}, { context });
      expectTypeOf(optional.build).toBeCallableWith();
    });

    it('should keep the check next to a component with a one-argument annotation', () => {
      const annotated: PromptComponent<{ task: z.ZodString }> = createPromptComponent({
        key: 'annotated',
        schema: z.object({ task: z.string() }),
        template: '{{task}}',
      });
      const template: TemplateFunction<{ task: z.ZodString }> = ({ input }) => input.task;
      const templated = createPromptComponent({
        key: 'templated',
        schema: annotated.schema,
        template,
      });
      const mixed = createPromptComposition({
        id: 'mixed',
        components: [annotated, templated, languageComponent],
      });

      // @ts-expect-error the context is required
      expectTypeOf(mixed.build).toBeCallableWith({ task: 'x' });
    });

    it('should have no context in a template without a contextSchema', () => {
      createPromptComponent({
        key: 'untyped',
        // @ts-expect-error context is not declared
        template: ({ context }) => String(context),
      });
    });

    it('should accept any context without a contextSchema', () => {
      const plain = createPromptComposition({ id: 'plain', components: [staticComponent] });
      expectTypeOf(plain.build).toBeCallableWith({}, { context: { anything: 1 } });
    });

    it('should fit into a list of PromptComposition', () => {
      expectTypeOf(composition).toExtend<PromptComposition>();
    });
  });
});
