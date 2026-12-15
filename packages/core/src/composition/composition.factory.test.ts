import { z } from 'zod';
import { createPromptComponent } from '../component';
import { createPromptComposition } from './composition.factory';
import { createCompositionPattern } from './pattern/composition-pattern.factory';
import { RACE_PATTERN } from './pattern/composition-pattern.prebuilt';
import type { ComposableComponent, MessageRole, WrapperStyle } from './composition.types';

describe('createPromptComposition', () => {
  const userComponent = createPromptComponent({
    key: 'role',
    schema: z.object({ role: z.string() }),
    template: 'You are a {{role}}.',
  });

  const taskComponent = createPromptComponent({
    key: 'task',
    schema: z.object({ task: z.string() }),
    template: 'Task: {{task}}',
  });

  const rulesComponent = createPromptComponent({
    key: 'rules',
    schema: z.object({ rules: z.string() }),
    template: 'Rules: {{rules}}',
  });

  describe('schema parsing', () => {
    it('should apply component transforms once when building', () => {
      const lengthComponent = createPromptComponent({
        key: 'length',
        schema: z.object({ text: z.string().transform((value) => value.length) }),
        template: 'Length: {{text}}',
      });
      const composition = createPromptComposition({
        id: 'transform-once',
        components: [lengthComponent],
      });

      const prompt = composition.build({ text: 'abcd' });

      expect(prompt.asString()).toBe('Length: 4');
      expect(prompt.metadata.inputData).toEqual({ text: 4 });
    });

    it('should let components share a field through the same schema', () => {
      const locale = z.enum(['en', 'es']);
      const composition = createPromptComposition({
        id: 'shared-field',
        components: [
          createPromptComponent({
            key: 'first',
            schema: z.object({ locale }),
            template: '1 {{locale}}',
          }),
          createPromptComponent({
            key: 'second',
            schema: z.object({ locale }),
            template: '2 {{locale}}',
          }),
        ],
      });

      expect(composition.build({ locale: 'es' }).asString()).toBe('1 es\n2 es');
      expect(() => composition.build({ locale: 'fr' as 'es' })).toThrow(/Path: locale/);
    });

    it('should reject a field with different schemas', () => {
      const first = createPromptComponent({
        key: 'first',
        schema: z.object({ v: z.string() }),
        template: '{{v}}',
      });
      const second = createPromptComponent({
        key: 'second',
        schema: z.object({ v: z.number() }),
        template: '{{v}}',
      });

      expect(() =>
        createPromptComposition({ id: 'conflict', components: [first, second] }),
      ).toThrow(
        /Field "v" has different schemas in components "first" and "second" of composition "conflict"/,
      );
    });

    it('should accept fields named like object prototype members', () => {
      const component = createPromptComponent({
        key: 'constructor',
        schema: z.object({ toString: z.string() }),
        template: '{{toString}}',
      });
      const composition = createPromptComposition({
        id: 'prototype',
        components: [component, taskComponent],
        messageRoles: { task: 'user' },
      });

      expect(composition.build({ toString: 'x', task: 'help' }).asMessages()).toEqual([
        { role: 'user', content: 'Task: help' },
      ]);
    });

    it.each([
      ['redefines', (s: z.ZodObject) => s.extend({ n: z.number().transform((n) => n * 2) })],
      ['makes optional', (s: z.ZodObject) => s.partial()],
      ['removes', (s: z.ZodObject) => s.omit({ n: true })],
    ])('should reject an augmentSchema that %s a component field', (_name, augmentSchema) => {
      const countComponent: ComposableComponent = createPromptComponent({
        key: 'count',
        schema: z.object({ n: z.number() }),
        template: 'N={{n}}',
      });

      expect(() =>
        createPromptComposition({ id: 'augmented', components: [countComponent], augmentSchema }),
      ).toThrow(/augmentSchema of composition "augmented" redefines or removes .* "n"/);
    });

    it('should reject an augmentSchema that does not return an object schema', () => {
      expect(() =>
        createPromptComposition({
          id: 'augmented',
          components: [taskComponent],
          augmentSchema: () => undefined as never,
        }),
      ).toThrow(/must return a Zod object schema/);
    });

    it('should apply rules between fields from augmentSchema', () => {
      const composition = createPromptComposition({
        id: 'rules',
        components: [userComponent, taskComponent],
        augmentSchema: (schema) =>
          schema.refine((data) => data.role !== data.task, { message: 'Must differ' }),
      });

      expect(composition.build({ role: 'a', task: 'b' }).asString()).toContain('Task: b');
      expect(() => composition.build({ role: 'a', task: 'a' })).toThrow(/Must differ/);
    });

    it('should give strict and loose components only their fields', () => {
      const seen: unknown[] = [];
      const strict = createPromptComponent({
        key: 'strict',
        schema: z.strictObject({ a: z.string() }),
        template: '{{a}}',
      });
      const loose = createPromptComponent({
        key: 'loose',
        schema: z.looseObject({ b: z.string() }),
        template: ({ input }) => {
          seen.push(input);
          return input.b;
        },
      });
      const composition = createPromptComposition({ id: 'mixed', components: [strict, loose] });

      expect(composition.build({ a: 'A', b: 'B' }).asString()).toBe('A\nB');
      expect(seen).toEqual([{ b: 'B' }]);
    });

    it('should read inherited getters, like Zod', () => {
      class Request {
        text = 'help';
        get task() {
          return this.text;
        }
      }
      const composition = createPromptComposition({ id: 'getter', components: [taskComponent] });

      expect(composition.build(new Request()).asString()).toBe('Task: help');
    });

    it('should expose the Zod error as the cause', () => {
      const composition = createPromptComposition({ id: 'cause', components: [taskComponent] });

      try {
        composition.build({ task: 1 as unknown as string });
        expect.unreachable();
      } catch (error) {
        expect((error as Error).cause).toBeInstanceOf(z.ZodError);
      }
    });

    it('should pass each component only its own fields', () => {
      const seen: string[][] = [];
      const firstComponent = createPromptComponent({
        key: 'first',
        schema: z.object({ a: z.string() }),
        template: ({ input }) => {
          seen.push(Object.keys(input));
          return input.a;
        },
      });
      const secondComponent = createPromptComponent({
        key: 'second',
        schema: z.object({ b: z.string() }),
        template: '{{b}}',
      });
      const composition = createPromptComposition({
        id: 'own-fields',
        components: [firstComponent, secondComponent],
        augmentSchema: (schema) => schema.extend({ extra: z.string().default('x') }),
      });

      expect(composition.build({ a: 'A', b: 'B' }).asString()).toBe('A\nB');
      expect(seen).toEqual([['a']]);
    });

    it('should apply schema defaults once when building', () => {
      const noteComponent = createPromptComponent({
        key: 'note',
        schema: z.object({ note: z.string().optional().default('none') }),
        template: 'Note: {{note}}',
      });
      const composition = createPromptComposition({ id: 'defaults', components: [noteComponent] });

      expect(composition.build({}).asString()).toBe('Note: none');
    });
  });

  describe('Edge cases', () => {
    it('should handle empty components array', () => {
      const composition = createPromptComposition({
        id: 'empty-composition',
        components: [],
      });

      expect(composition.components).toHaveLength(0);

      const prompt = composition.build({});
      expect(prompt.asString()).toBe('');
      expect(prompt.asMessages()).toEqual([]);
      expect(prompt.metadata.components).toHaveLength(0);
    });

    it('should handle component with empty schema', () => {
      const emptySchemaComponent = createPromptComponent({
        key: 'static',
        schema: z.object({}), // Empty schema
        template: 'Static text without variables',
      });

      const composition = createPromptComposition({
        id: 'empty-schema',
        components: [emptySchemaComponent, userComponent],
      });

      const prompt = composition.build({ role: 'assistant' });
      expect(prompt.asString()).toContain('Static text');
      expect(prompt.asString()).toContain('assistant');
    });

    it('should reject duplicate component keys', () => {
      const comp1 = createPromptComponent({
        key: 'duplicate-key',
        schema: z.object({ name: z.string() }),
        template: 'First: {{name}}',
      });

      const comp2 = createPromptComponent({
        key: 'duplicate-key', // Same key as comp1
        schema: z.object({ age: z.number() }),
        template: 'Second: {{age}}',
      });

      // Should throw error on duplicate keys
      expect(() => {
        createPromptComposition({
          id: 'duplicate-keys',
          components: [comp1, comp2],
        });
      }).toThrow(/Duplicate component key "duplicate-key"/);
    });

    it.each([
      ['a key that is not a component', { rol: 'system' }, /has "rol", which is not a component/],
      ['an unknown role', { role: 'tool' }, /Invalid role "tool" for component "role"/],
    ])('should reject messageRoles with %s', (_name, messageRoles, message) => {
      expect(() =>
        createPromptComposition({
          id: 'roles',
          components: [userComponent, taskComponent],
          messageRoles: messageRoles as Record<string, MessageRole>,
        }),
      ).toThrow(message);
    });

    it.each(['XML', '', null, { after: () => '' }, { before: () => '', after: 'x' }])(
      'should reject the componentWrapper %j',
      (componentWrapper) => {
        expect(() =>
          createPromptComposition({
            id: 'wrapper',
            components: [taskComponent],
            componentWrapper: componentWrapper as unknown as WrapperStyle,
          }),
        ).toThrow(/Invalid componentWrapper in composition "wrapper"/);
      },
    );

    it('should reject unknown options and a missing id', () => {
      const components = [taskComponent];
      const withExtra = { id: 'extra', components, separator: '\n\n' };

      expect(() => createPromptComposition(withExtra)).toThrow(/Unknown option "separator"/);
      expect(() => createPromptComposition({ components } as never)).toThrow(
        /Invalid composition ID: "undefined"/,
      );
    });

    it('should handle empty messageRoles object', () => {
      const composition = createPromptComposition({
        id: 'empty-message-roles',
        components: [userComponent, taskComponent],
        messageRoles: {}, // Empty object - all components filtered out
      });

      const prompt = composition.build({
        role: 'assistant',
        task: 'help users',
      });

      const messages = prompt.asMessages();
      expect(messages).toHaveLength(0); // No messages since all filtered
    });

    describe('components that render empty', () => {
      const noteComponent = createPromptComponent({
        key: 'note',
        schema: z.object({ note: z.string().optional() }),
        template: ({ input }) => input.note ?? '',
      });
      const hintComponent = createPromptComponent({
        key: 'hint',
        schema: z.object({ hint: z.string().optional().default('') }),
        template: '{{hint}}',
      });

      it.each([
        { position: 'first', components: [noteComponent, userComponent, taskComponent] },
        { position: 'middle', components: [userComponent, noteComponent, taskComponent] },
        { position: 'last', components: [userComponent, taskComponent, noteComponent] },
      ])('should leave out the $position component without a separator', ({ components }) => {
        const composition = createPromptComposition({ id: 'empty-render', components });

        const prompt = composition.build({ role: 'assistant', task: 'help' });

        const expected = 'You are a assistant.\nTask: help';
        expect(prompt.asString()).toBe(expected);
        expect(prompt.asMessages()).toEqual([{ role: 'system', content: expected }]);
      });

      it.each([
        { name: 'xml', wrapper: 'xml', expected: '<task>\nTask: help\n</task>' },
        { name: 'markdown', wrapper: 'markdown', expected: '## Task\nTask: help' },
        { name: 'brackets', wrapper: 'brackets', expected: '[TASK]\nTask: help\n[/TASK]' },
        {
          name: 'custom',
          wrapper: { before: (key: string) => `--${key}--` },
          expected: '--task--Task: help',
        },
      ] as const)('should not add the $name wrapper', ({ wrapper, expected }) => {
        const composition = createPromptComposition({
          id: 'empty-wrapper',
          components: [noteComponent, taskComponent],
          componentWrapper: wrapper,
        });

        expect(composition.build({ task: 'help' }).asString()).toBe(expected);
      });

      it('should not create a message with messageRoles', () => {
        const composition = createPromptComposition({
          id: 'empty-message',
          components: [userComponent, noteComponent, taskComponent],
          componentWrapper: 'xml',
          messageRoles: { role: 'system', note: 'user', task: 'user' },
        });

        const prompt = composition.build({ role: 'assistant', task: 'help' });

        expect(prompt.asMessages()).toEqual([
          { role: 'system', content: '<role>\nYou are a assistant.\n</role>' },
          { role: 'user', content: '<task>\nTask: help\n</task>' },
        ]);
      });

      it('should return no messages when only unmapped components have content', () => {
        const composition = createPromptComposition({
          id: 'mapped-empty',
          components: [noteComponent, taskComponent],
          messageRoles: { note: 'system' },
        });

        const prompt = composition.build({ task: 'help' });

        expect(prompt.asString()).toBe('Task: help');
        expect(prompt.asMessages()).toEqual([]);
      });

      it.each([
        { name: 'without messageRoles', messageRoles: undefined },
        { name: 'with messageRoles', messageRoles: { note: 'system', hint: 'user' } },
      ] as const)(
        'should return no text and no messages when all are empty, $name',
        ({ messageRoles }) => {
          const composition = createPromptComposition({
            id: 'all-empty',
            components: [noteComponent, hintComponent],
            componentWrapper: 'xml',
            messageRoles,
          });

          const prompt = composition.build({});

          expect(prompt.asString()).toBe('');
          expect(prompt.asMessages()).toEqual([]);
        },
      );

      it.each([' ', '\n'])('should keep whitespace-only content %j', (note) => {
        const composition = createPromptComposition({
          id: 'whitespace-render',
          components: [noteComponent, taskComponent],
        });

        expect(composition.build({ note, task: 'help' }).asString()).toBe(`${note}\nTask: help`);
      });

      it('should keep every component and its optimization in the metadata', () => {
        const usersComponent = createPromptComponent({
          key: 'users',
          schema: z.object({ users: z.array(z.object({ id: z.number() })) }),
          template: () => '',
          optimizer: { toon: true },
        });
        const composition = createPromptComposition({
          id: 'empty-metadata',
          components: [usersComponent, taskComponent],
        });

        const prompt = composition.build({ users: [{ id: 1 }], task: 'help' });

        expect(prompt.asString()).toBe('Task: help');
        expect(prompt.metadata.components).toEqual([
          { key: 'users', optimization: { keysOptimized: ['users'] } },
          { key: 'task' },
        ]);
      });

      it('should build when a component required by the pattern renders empty', () => {
        const composition = createPromptComposition({
          id: 'empty-pattern',
          components: [noteComponent, taskComponent],
          pattern: createCompositionPattern({
            id: 'NOTE_TASK',
            description: 'Note and task',
            components: [
              { key: 'note', description: 'Note' },
              { key: 'task', description: 'Task' },
            ],
          }),
        });

        expect(composition.build({ task: 'help' }).asString()).toBe('Task: help');
      });
    });

    it('should handle single component without separator', () => {
      const composition = createPromptComposition({
        id: 'single-component',
        components: [userComponent],
      });

      const prompt = composition.build({ role: 'assistant' });
      const text = prompt.asString();

      // Single component should not have separator
      expect(text).toBe('You are a assistant.');
      expect(text).not.toContain('\n\n');
    });
  });

  describe('ID validation', () => {
    it('should accept valid composition IDs', () => {
      expect(() =>
        createPromptComposition({
          id: 'valid-id',
          components: [userComponent],
        }),
      ).not.toThrow();

      expect(() =>
        createPromptComposition({
          id: 'valid_id',
          components: [userComponent],
        }),
      ).not.toThrow();

      expect(() =>
        createPromptComposition({
          id: 'ValidID123',
          components: [userComponent],
        }),
      ).not.toThrow();
    });

    it('should reject IDs starting with numbers', () => {
      expect(() =>
        createPromptComposition({
          id: '123-invalid',
          components: [userComponent],
        }),
      ).toThrow(/Invalid composition ID/);
    });

    it('should reject IDs with special characters', () => {
      expect(() =>
        createPromptComposition({
          id: 'invalid@id',
          components: [userComponent],
        }),
      ).toThrow(/Invalid composition ID/);

      expect(() =>
        createPromptComposition({
          id: 'invalid.id',
          components: [userComponent],
        }),
      ).toThrow(/Invalid composition ID/);
    });

    it('should reject IDs with spaces', () => {
      expect(() =>
        createPromptComposition({
          id: 'invalid id',
          components: [userComponent],
        }),
      ).toThrow(/Invalid composition ID/);
    });
  });

  it('should create a composition with valid structure', () => {
    const composition = createPromptComposition({
      id: 'test-composition',
      components: [userComponent, taskComponent],
    });

    expect(composition.id).toBe('test-composition');
    expect(composition.components).toHaveLength(2);
    expect(composition.componentWrapper).toBe('none'); // Default wrapper
  });

  it('should build prompt with valid data', () => {
    const composition = createPromptComposition({
      id: 'build-test',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    expect(prompt.asString()).toContain('You are a assistant');
    expect(prompt.asString()).toContain('Task: help users');
    expect(prompt.metadata.id).toBe('build-test');
  });

  it('should render components with default separator', () => {
    const composition = createPromptComposition({
      id: 'separator-test',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    // Default separator is now '\n' (single newline)
    expect(prompt.asString()).toContain('\n');
  });

  it('should apply xml wrapper to components', () => {
    const composition = createPromptComposition({
      id: 'xml-wrapper-test',
      components: [userComponent, taskComponent],
      componentWrapper: 'xml',
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const text = prompt.asString();
    expect(text).toContain('<role>');
    expect(text).toContain('</role>');
    expect(text).toContain('<task>');
    expect(text).toContain('</task>');
  });

  it('should apply markdown wrapper to components', () => {
    const composition = createPromptComposition({
      id: 'markdown-wrapper-test',
      components: [userComponent, taskComponent],
      componentWrapper: 'markdown',
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const text = prompt.asString();
    expect(text).toContain('## Role');
    expect(text).toContain('## Task');
  });

  it('should apply brackets wrapper to components', () => {
    const composition = createPromptComposition({
      id: 'brackets-wrapper-test',
      components: [userComponent, taskComponent],
      componentWrapper: 'brackets',
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const text = prompt.asString();
    expect(text).toContain('[ROLE]');
    expect(text).toContain('[/ROLE]');
    expect(text).toContain('[TASK]');
    expect(text).toContain('[/TASK]');
  });

  it('should apply custom wrapper to components', () => {
    const composition = createPromptComposition({
      id: 'custom-wrapper-test',
      components: [userComponent, taskComponent],
      componentWrapper: {
        before: (key) => `=== ${key.toUpperCase()} ===\n`,
        after: () => '\n---',
      },
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const text = prompt.asString();
    expect(text).toContain('=== ROLE ===');
    expect(text).toContain('---');
    expect(text).toContain('=== TASK ===');
  });

  it('should apply custom wrapper without after function', () => {
    const composition = createPromptComposition({
      id: 'custom-wrapper-no-after',
      components: [userComponent, taskComponent],
      componentWrapper: {
        before: (key) => `### ${key.toUpperCase()} ###\n`,
        // No 'after' - testing optional after
      },
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const text = prompt.asString();
    expect(text).toContain('### ROLE ###');
    expect(text).toContain('### TASK ###');
    // Should not have any "after" content
    expect(text).not.toContain('---');
  });

  it('should work without inputSchema components', () => {
    const staticComponent = createPromptComponent({
      key: 'static',
      template: 'Static content',
    });

    const composition = createPromptComposition({
      id: 'static-test',
      components: [staticComponent],
    });

    const prompt = composition.build({});
    expect(prompt.asString()).toBe('Static content');
  });

  it('should build with individual component breakdown', () => {
    const composition = createPromptComposition({
      id: 'render-test',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    // Check that prompt contains both components
    const text = prompt.asString();
    expect(text).toContain('assistant');
    expect(text).toContain('help users');

    // Check metadata has 2 components
    expect(prompt.metadata.components.map((component) => component.key)).toEqual(['role', 'task']);
  });

  it('should validate input data', () => {
    const composition = createPromptComposition({
      id: 'validation-test',
      components: [userComponent, taskComponent],
    });

    // Valid data should build without throwing
    expect(() =>
      composition.build({
        role: 'assistant',
        task: 'help users',
      }),
    ).not.toThrow();

    // Invalid data should throw
    expect(() => {
      composition.build({
        role: 'assistant',
        // Missing task
      } as { role: string; task: string });
    }).toThrow();
  });

  it('should throw error on invalid data during build', () => {
    const composition = createPromptComposition({
      id: 'error-test',
      components: [userComponent, taskComponent],
    });

    expect(() => {
      composition.build({
        role: 'assistant',
        // Missing task
      } as { role: string; task: string });
    }).toThrow();
  });

  it('should throw error on invalid data during build', () => {
    const composition = createPromptComposition({
      id: 'error-test',
      components: [userComponent, taskComponent],
    });

    expect(() => {
      composition.build({
        role: 'assistant',
        // Missing task
      } as { role: string; task: string });
    }).toThrow();
  });

  it('should return inferred schema', () => {
    const composition = createPromptComposition({
      id: 'schema-test',
      components: [userComponent, taskComponent],
    });

    const schema = composition.schema;

    expect(schema.shape['role']).toBeDefined();

    expect(schema.shape['task']).toBeDefined();
  });

  it('should augment schema when provided', () => {
    const composition = createPromptComposition({
      id: 'augment-test',
      components: [userComponent],
      augmentSchema: (schema) => schema.extend({ extra: z.string() }),
    });

    const schema = composition.schema;

    expect(schema.shape['role']).toBeDefined();

    expect(schema.shape['extra']).toBeDefined();
  });

  it('should create asMessages with default mapping', () => {
    const composition = createPromptComposition({
      id: 'messages-default',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const messages = prompt.asMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('assistant');
    expect(messages[0]?.content).toContain('help users');
  });

  it('should create asMessages with custom messageRoles', () => {
    const composition = createPromptComposition({
      id: 'messages-custom',
      components: [userComponent, taskComponent],
      messageRoles: {
        role: 'system',
        task: 'user',
      },
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    const messages = prompt.asMessages();
    expect(messages).toHaveLength(2);
    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('assistant');
    expect(messages[1]?.role).toBe('user');
    expect(messages[1]?.content).toContain('help users');
  });

  it('should filter unmapped components in messageRoles', () => {
    const composition = createPromptComposition({
      id: 'messages-filter',
      components: [userComponent, taskComponent, rulesComponent],
      messageRoles: {
        role: 'system',
        // Only role is mapped, task and rules should be filtered
      },
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
      rules: 'be polite',
    });

    const messages = prompt.asMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('assistant');
  });

  it('should validate with composition pattern', () => {
    const testPattern = createCompositionPattern({
      id: 'TestPatternComposition',
      description: 'Test pattern',
      components: [
        { key: 'role', description: 'Role' },
        { key: 'task', description: 'Task' },
      ],
    });

    const composition = createPromptComposition({
      id: 'pattern-test',
      components: [userComponent, taskComponent],
      pattern: testPattern,
    });

    expect(composition.pattern).toBe(testPattern);
  });

  it('should throw error for missing required components in pattern', () => {
    const strictPattern = createCompositionPattern({
      id: 'StrictPattern',
      description: 'Strict pattern',
      components: [
        { key: 'role', description: 'Role' },
        { key: 'task', description: 'Task' },
        { key: 'rules', description: 'Rules' },
      ],
    });

    expect(() => {
      createPromptComposition({
        id: 'missing-component',
        components: [userComponent, taskComponent], // Missing rules
        pattern: strictPattern,
      });
    }).toThrow('Missing required components: rules');
  });

  it('should throw error for wrong component order in pattern', () => {
    const orderPattern = createCompositionPattern({
      id: 'OrderPattern',
      description: 'Order matters',
      components: [
        { key: 'task', description: 'Task' },
        { key: 'role', description: 'Role' },
      ],
    });

    expect(() => {
      createPromptComposition({
        id: 'wrong-order',
        components: [userComponent, taskComponent], // Wrong order
        pattern: orderPattern,
      });
    }).toThrow(/does not match pattern.*required order/);
  });

  it('should report the expected and received order when extra components are interleaved', () => {
    const orderPattern = createCompositionPattern({
      id: 'InterleavedOrderPattern',
      components: [{ key: 'role' }, { key: 'task' }],
    });

    expect(() => {
      createPromptComposition({
        id: 'interleaved-wrong-order',
        components: [taskComponent, rulesComponent, userComponent],
        pattern: orderPattern,
      });
    }).toThrow(/Expected order: role, task\n>\s+Received order: task, role/);
  });

  it('should list every missing required component', () => {
    const strictPattern = createCompositionPattern({
      id: 'MultipleMissingPattern',
      components: [{ key: 'role' }, { key: 'task' }, { key: 'rules' }],
    });

    expect(() => {
      createPromptComposition({
        id: 'multiple-missing',
        components: [userComponent],
        pattern: strictPattern,
      });
    }).toThrow('Missing required components: task, rules');
  });

  it('should enforce a prebuilt pattern', () => {
    const staticComponent = (key: string) =>
      createPromptComponent({ key, template: `${key} section` });
    const raceComponents = ['role', 'action', 'context', 'expectation'].map(staticComponent);

    const composition = createPromptComposition({
      id: 'race-composition',
      components: raceComponents,
      pattern: RACE_PATTERN,
    });

    expect(composition.build({}).asString()).toBe(
      'role section\naction section\ncontext section\nexpectation section',
    );
    expect(() => {
      createPromptComposition({
        id: 'race-missing-expectation',
        components: raceComponents.slice(0, 3),
        pattern: RACE_PATTERN,
      });
    }).toThrow('Missing required components: expectation');
  });

  it('should pass context to render', () => {
    const contextComponent = createPromptComponent({
      key: 'context',
      template: ({ context }) => {
        const name = context?.['name'];
        return `Hello ${typeof name === 'string' ? name : 'unknown'}`;
      },
    });

    const composition = createPromptComposition({
      id: 'context-test',
      components: [contextComponent],
    });

    const prompt = composition.build({}, { context: { name: 'World' } });
    expect(prompt.asString()).toBe('Hello World');
  });

  it('should build when the composition matches the pattern structure', () => {
    const structuralPattern = createCompositionPattern({
      id: 'StructuralPattern',
      description: 'Role followed by task',
      components: [
        { key: 'role', description: 'Role component' },
        { key: 'task', description: 'Task component' },
      ],
    });

    const composition = createPromptComposition({
      id: 'structural-pattern',
      components: [userComponent, taskComponent],
      pattern: structuralPattern,
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help',
    });

    expect(prompt.asString()).toContain('assistant');
    expect(prompt.asString()).toContain('help');
  });

  it('should allow components that the pattern does not list', () => {
    const patternWithMissingComponent = createCompositionPattern({
      id: 'MissingComponentPattern',
      description: 'Pattern that does not list all components',
      components: [{ key: 'role', description: 'Role only' }],
    });

    const extraComponent = createPromptComponent({
      key: 'extra',
      schema: z.object({ extra: z.string() }),
      template: 'Extra: {{extra}}',
    });

    const composition = createPromptComposition({
      id: 'missing-component-test',
      components: [userComponent, extraComponent],
      pattern: patternWithMissingComponent,
    });

    const prompt = composition.build({
      role: 'assistant',
      extra: 'additional data',
    });

    expect(prompt.asString()).toContain('assistant');
    expect(prompt.asString()).toContain('additional data');
  });

  describe('Edge cases - Extra components not in pattern', () => {
    it('should allow extra components not listed in pattern', () => {
      const strictPattern = createCompositionPattern({
        id: 'partial-coverage',
        components: [{ key: 'role', description: 'Only validates role' }],
      });

      const extraComp = createPromptComponent({
        key: 'extra',
        schema: z.object({ extra: z.string() }),
        template: 'Extra: {{extra}}',
      });

      const composition = createPromptComposition({
        id: 'extra-comp-test',
        components: [userComponent, extraComp],
        pattern: strictPattern,
      });

      const prompt = composition.build({
        role: 'assistant',
        extra: 'additional',
      });

      expect(prompt.asString()).toContain('assistant');
      expect(prompt.asString()).toContain('additional');
    });
  });

  describe('optimization metadata propagation', () => {
    it('should propagate optimization metadata from components to composition', () => {
      const componentWithOptimizer = createPromptComponent({
        key: 'users-list',
        schema: z.object({
          users: z.array(z.object({ id: z.number(), name: z.string() })),
        }),
        optimizer: { toon: true },
        template: ({ optimized }) => `Users:\n${optimized.users}`,
      });

      const componentWithoutOptimizer = createPromptComponent({
        key: 'title',
        schema: z.object({
          title: z.string(),
        }),
        template: 'Title: {{title}}',
      });

      const composition = createPromptComposition({
        id: 'metadata-test',
        components: [componentWithoutOptimizer, componentWithOptimizer],
      });

      const prompt = composition.build({
        title: 'Team Members',
        users: [
          { id: 1, name: 'Alice' },
          { id: 2, name: 'Bob' },
        ],
      });

      // Check title component (no optimization)
      const titleMetadata = prompt.metadata.components.find((c) => c.key === 'title');
      expect(titleMetadata?.optimization).toBeUndefined();

      // Check users-list component (with optimization)
      const usersMetadata = prompt.metadata.components.find((c) => c.key === 'users-list');
      expect(usersMetadata?.optimization).toBeDefined();
      expect(usersMetadata?.optimization?.keysOptimized).toEqual(['users']);
    });
  });
});
