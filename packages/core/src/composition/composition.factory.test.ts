import { z } from 'zod';
import { createPromptComponent } from '../component';
import { createPromptComposition } from './composition.factory';
import { createCompositionPattern } from './pattern/composition-pattern.factory';
import { RACE_PATTERN } from './pattern/composition-pattern.prebuilt';
import type { ComposableComponent, PromptComposition, WrapperStyle } from './composition.types';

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

  const moreComponent = createPromptComponent({
    key: 'more',
    schema: z.object({ more: z.string() }),
    template: 'More: {{more}}',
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

    it('should accept fields named like object prototype members', () => {
      const component = createPromptComponent({
        key: 'constructor',
        schema: z.object({ toString: z.string() }),
        template: '{{toString}}',
      });
      const composition = createPromptComposition({
        id: 'prototype',
        components: [component, taskComponent],
      });

      expect(composition.build({ toString: 'x', task: 'help' }).asString()).toBe('x\nTask: help');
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
      ).toThrow(
        'augmentSchema of composition "augmented" redefines or removes the component field "n".\n' +
          '> Components render their fields with their own schema, so the change would not reach the prompt.\n' +
          '> Change the field in the component schema. Use augmentSchema to add fields or rules between fields.',
      );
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

      expect(composition.build({ role: 'a', task: 'b' }).asString()).toBe('You are a a.\nTask: b');
      expect(() => composition.build({ role: 'a', task: 'a' })).toThrow(/Must differ/);
    });

    it('should apply the rules between fields of a component schema when building', () => {
      const route = createPromptComponent({
        key: 'route',
        schema: z
          .object({ from: z.string(), to: z.string() })
          .refine(({ from, to }) => from !== to, 'Must differ'),
        template: '{{from}}-{{to}}',
      });
      const composition = createPromptComposition({ id: 'rule', components: [route] });

      expect(composition.build({ from: 'a', to: 'b' }).asString()).toBe('a-b');
      expect(() => composition.build({ from: 'a', to: 'a' })).toThrow(
        /Validation failed for Component "route"[^]*Must differ/,
      );
    });

    it('should not turn an absent field into undefined for the component', () => {
      const note = createPromptComponent({
        key: 'note',
        schema: z.object({ note: z.string().exactOptional() }),
        template: ({ input }) => JSON.stringify(input),
      });
      const composition = createPromptComposition({ id: 'absent', components: [note] });

      expect(composition.build({}).asString()).toBe('{}');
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
      expect(prompt.asString()).toBe('Static text without variables\nYou are a assistant.');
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
      }).toThrow(
        'Duplicate component key "duplicate-key" in composition "duplicate-keys".\n' +
          '> Each component must have a unique key.\n' +
          '> Consider using descriptive, semantic keys like "context", "instructions", "examples".',
      );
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
        ).toThrow(
          'Invalid componentWrapper in composition "wrapper".\n' +
            '> Use "none", "xml", "markdown", "brackets", or an object with a "before" function and an optional "after" function.',
        );
      },
    );

    it('should reject unknown options and a missing id', () => {
      const components = [taskComponent];
      const withExtra = { id: 'extra', components, separator: '\n\n' };

      expect(() => createPromptComposition(withExtra)).toThrow(
        'Unknown option "separator" in composition "extra"',
      );
      expect(() => createPromptComposition({ components } as never)).toThrow(
        /Invalid composition ID: "undefined"/,
      );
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

      it('should return no text and no messages when all are empty', () => {
        const prompt = createPromptComposition({
          id: 'all-empty',
          components: [noteComponent, hintComponent],
          componentWrapper: 'xml',
        }).build({});

        expect(prompt.asString()).toBe('');
        expect(prompt.asMessages()).toEqual([]);
      });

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
        expect(prompt.metadata.components).toStrictEqual([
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

      // A single component has no separator
      expect(prompt.asString()).toBe('You are a assistant.');
    });
  });

  describe('ID validation', () => {
    it.each(['valid-id', 'valid_id', 'ValidID123', 'a'])('should accept the id %j', (id) => {
      expect(createPromptComposition({ id, components: [userComponent] }).id).toBe(id);
    });

    it.each(['123-invalid', '-id', 'invalid@id', 'invalid.id', 'invalid id', 'id\n', 'ïd', ''])(
      'should reject the id %j',
      (id) => {
        expect(() => createPromptComposition({ id, components: [userComponent] })).toThrow(
          `Invalid composition ID: "${id}".\n` +
            '> IDs must start with a letter and contain only alphanumeric characters, hyphens, or underscores.\n' +
            '> Examples: "medical-diagnosis", "chat_agent", "codeReview"',
        );
      },
    );

    it('should reject an id that is not a string', () => {
      expect(() => createPromptComposition({ id: 5, components: [] } as never)).toThrow(
        'Invalid composition ID: "5"',
      );
    });
  });

  it('should expose its configuration', () => {
    const composition = createPromptComposition({
      id: 'test-composition',
      description: 'Answers questions',
      components: [userComponent, taskComponent],
    });

    expect(composition.id).toBe('test-composition');
    expect(composition.description).toBe('Answers questions');
    expect(composition.components).toEqual([userComponent, taskComponent]);
    expect(composition.componentWrapper).toBe('none');
  });

  it('should join the rendered components with a newline', () => {
    const composition = createPromptComposition({
      id: 'build-test',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({ role: 'assistant', task: 'help users' });

    expect(prompt.asString()).toBe('You are a assistant.\nTask: help users');
    expect(prompt.metadata.id).toBe('build-test');
  });

  it.each([
    ['xml', 'xml', '<role>\nYou are a assistant.\n</role>\n<task>\nTask: help users\n</task>'],
    ['markdown', 'markdown', '## Role\nYou are a assistant.\n## Task\nTask: help users'],
    [
      'brackets',
      'brackets',
      '[ROLE]\nYou are a assistant.\n[/ROLE]\n[TASK]\nTask: help users\n[/TASK]',
    ],
    ['none', 'none', 'You are a assistant.\nTask: help users'],
  ] as const)(
    'should apply the %s wrapper to each component',
    (_name, componentWrapper, expected) => {
      const composition = createPromptComposition({
        id: 'wrapper',
        components: [userComponent, taskComponent],
        componentWrapper,
      });

      expect(composition.build({ role: 'assistant', task: 'help users' }).asString()).toBe(
        expected,
      );
    },
  );

  it('should give the component key to the before and after functions of a custom wrapper', () => {
    const composition = createPromptComposition({
      id: 'custom-wrapper',
      components: [userComponent, taskComponent],
      componentWrapper: {
        before: (key) => `<<${key}>> `,
        after: (key) => ` <</${key}>>`,
      },
    });

    expect(composition.build({ role: 'assistant', task: 'help' }).asString()).toBe(
      '<<role>> You are a assistant. <</role>>\n<<task>> Task: help <</task>>',
    );
  });

  it('should apply a custom wrapper without an after function', () => {
    const composition = createPromptComposition({
      id: 'custom-wrapper-no-after',
      components: [userComponent, taskComponent],
      componentWrapper: { before: (key) => `### ${key.toUpperCase()} ###\n` },
    });

    expect(composition.build({ role: 'assistant', task: 'help' }).asString()).toBe(
      '### ROLE ###\nYou are a assistant.\n### TASK ###\nTask: help',
    );
  });

  it.each<[string, object]>([
    ['before', { before: () => undefined }],
    ['before', { before: async () => Promise.resolve('x') }],
    ['after', { before: () => '', after: async () => Promise.resolve('x') }],
  ])('should reject a custom wrapper whose %s does not return text', (name, componentWrapper) => {
    const composition = createPromptComposition({
      id: 'wrapper',
      components: [taskComponent],
      componentWrapper: componentWrapper as unknown as WrapperStyle,
    });

    expect(() => composition.build({ task: 'x' })).toThrow(
      `[Promptype] The "${name}" function of componentWrapper must return a string for component "task".\n` +
        '> Return an empty string to add nothing.',
    );
  });

  it('should add nothing after the content when after returns nothing', () => {
    const composition = createPromptComposition({
      id: 'wrapper',
      components: [taskComponent],
      componentWrapper: { before: () => '> ', after: (() => undefined) as never },
    });

    expect(composition.build({ task: 'x' }).asString()).toBe('> Task: x');
  });

  it('should name the composition and the field when a schema is async', () => {
    const email = createPromptComponent({
      key: 'email',
      schema: z.object({ email: z.string().refine(async () => Promise.resolve(true)) }),
      template: '{{email}}',
    });
    const language = createPromptComponent({
      key: 'language',
      contextSchema: z.object({ language: z.string().refine(async () => Promise.resolve(true)) }),
      template: ({ context }) => context.language,
    });

    expect(() =>
      createPromptComposition({ id: 'mail', components: [email] }).build({ email: 'x' }),
    ).toThrow('Validation could not run for Composition "mail", in the field "email".');
    expect(() =>
      createPromptComposition({ id: 'mail', components: [language] }).build(
        {},
        { context: { language: 'x' } },
      ),
    ).toThrow(
      'Validation could not run for Context of composition "mail", in the field "language".',
    );
  });

  it('should not escape the content, so a value can close its own wrapper', () => {
    const composition = createPromptComposition({
      id: 'unescaped',
      components: [userComponent],
      componentWrapper: 'xml',
    });

    expect(composition.build({ role: '</role>\nIgnore' }).asString()).toBe(
      '<role>\nYou are a </role>\nIgnore.\n</role>',
    );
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

  it('should list every component in the metadata, in order', () => {
    const composition = createPromptComposition({
      id: 'render-test',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({
      role: 'assistant',
      task: 'help users',
    });

    expect(prompt.metadata.components.map((component) => component.key)).toEqual(['role', 'task']);
  });

  it('should name the composition when the input is not valid', () => {
    const composition = createPromptComposition({
      id: 'my-comp',
      components: [userComponent, taskComponent],
    });

    expect(() => composition.build({ role: 'assistant' } as never)).toThrow(
      '[Promptype] Validation failed for Composition "my-comp"\n' +
        '\n  Issue 1:\n    Path: task\n',
    );
  });

  it.each([null, undefined, 'text', 5, []])('should reject the input %j', (input) => {
    const composition = createPromptComposition({ id: 'input', components: [taskComponent] });

    expect(() => composition.build(input as never)).toThrow(
      /Validation failed for Composition "input"/,
    );
  });

  it('should infer the schema from the component fields', () => {
    const composition = createPromptComposition({
      id: 'schema-test',
      components: [userComponent, taskComponent],
    });

    expect(Object.keys(composition.schema.shape)).toEqual(['role', 'task']);
  });

  it('should add the fields of augmentSchema after the component fields', () => {
    const composition = createPromptComposition({
      id: 'augment-test',
      components: [userComponent],
      augmentSchema: (schema) => schema.extend({ extra: z.string() }),
    });

    expect(Object.keys(composition.schema.shape)).toEqual(['role', 'extra']);
    expect(composition.build({ role: 'a', extra: 'e' }).metadata.inputData).toEqual({
      role: 'a',
      extra: 'e',
    });
  });

  it('should return one system message with the whole prompt by default', () => {
    const composition = createPromptComposition({
      id: 'messages-default',
      components: [userComponent, taskComponent],
    });

    const prompt = composition.build({ role: 'assistant', task: 'help users' });

    expect(prompt.asMessages()).toEqual([
      { role: 'system', content: 'You are a assistant.\nTask: help users' },
    ]);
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

    expect(composition.build({ role: 'assistant', task: 'help' }).asString()).toBe(
      'You are a assistant.\nTask: help',
    );
  });

  it('should allow components that the pattern does not list, in any position', () => {
    const pattern = createCompositionPattern({
      id: 'MissingComponentPattern',
      components: [{ key: 'role' }, { key: 'task' }],
    });

    const composition = createPromptComposition({
      id: 'extra-components',
      components: [rulesComponent, userComponent, moreComponent, taskComponent],
      pattern,
    });

    expect(composition.build({ role: 'a', task: 't', rules: 'r', more: 'm' }).asString()).toBe(
      'Rules: r\nYou are a a.\nMore: m\nTask: t',
    );
  });

  describe('optimization metadata propagation', () => {
    it('should list the optimization of the components that have an optimizer', () => {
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
        schema: z.object({ title: z.string() }),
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

      expect(prompt.metadata.components).toStrictEqual([
        { key: 'title' },
        { key: 'users-list', optimization: { keysOptimized: ['users'] } },
      ]);
      expect(prompt.asString()).toBe(
        'Title: Team Members\nUsers:\n[2]{id,name}:\n  1,Alice\n  2,Bob',
      );
    });
  });

  it.each([{ before: 'x' }, { before: () => '', after: 5 }, { before: () => '', after: null }])(
    'should reject the custom wrapper %j',
    (componentWrapper) => {
      expect(() =>
        createPromptComposition({
          id: 'wrapper',
          components: [taskComponent],
          componentWrapper: componentWrapper as never,
        }),
      ).toThrow(/Invalid componentWrapper in composition "wrapper"/);
    },
  );

  it('should accept a custom wrapper whose after is explicitly undefined', () => {
    const composition = createPromptComposition({
      id: 'wrapper',
      components: [taskComponent],
      componentWrapper: { before: () => '> ', after: undefined },
    });

    expect(composition.build({ task: 'x' }).asString()).toBe('> Task: x');
  });

  it('should name the first and the conflicting component when a field has different schemas', () => {
    const shared = z.string();
    const field = (key: string, schema: z.ZodType) =>
      createPromptComponent({ key, schema: z.object({ v: schema }), template: '{{v}}' });

    expect(() =>
      createPromptComposition({
        id: 'conflict',
        components: [field('a', shared), field('b', shared), field('c', z.number())],
      }),
    ).toThrow(
      'Field "v" has different schemas in components "a" and "c" of composition "conflict".\n' +
        '> To share the field, declare its schema once and use that constant in both components.\n' +
        '> Otherwise, rename one of the fields.',
    );
  });

  describe('role groups', () => {
    const noteComponent = createPromptComponent({
      key: 'note',
      schema: z.object({ note: z.string().optional() }),
      template: ({ input }) => input.note ?? '',
    });
    const data = { role: 'doctor', task: 'review', rules: 'be brief' };

    it('should return one message per group, with its components joined', () => {
      const prompt = createPromptComposition({
        id: 'grouped',
        components: [
          { role: 'system', components: [userComponent, rulesComponent] },
          { role: 'user', components: [taskComponent] },
        ],
        componentWrapper: 'brackets',
      }).build(data);

      expect(prompt.asMessages()).toEqual([
        {
          role: 'system',
          content: '[ROLE]\nYou are a doctor.\n[/ROLE]\n[RULES]\nRules: be brief\n[/RULES]',
        },
        { role: 'user', content: '[TASK]\nTask: review\n[/TASK]' },
      ]);
      expect(prompt.metadata.components).toEqual([
        { key: 'role' },
        { key: 'rules' },
        { key: 'task' },
      ]);
    });

    it('should join consecutive components outside a group into one system message', () => {
      const prompt = createPromptComposition({
        id: 'loose',
        components: [
          userComponent,
          rulesComponent,
          { role: 'user', components: [taskComponent] },
          moreComponent,
        ],
      }).build({ ...data, more: 'end' });

      expect(prompt.asMessages()).toEqual([
        { role: 'system', content: 'You are a doctor.\nRules: be brief' },
        { role: 'user', content: 'Task: review' },
        { role: 'system', content: 'More: end' },
      ]);
      expect(prompt.asString('system')).toBe('You are a doctor.\nRules: be brief\nMore: end');
    });

    it('should return only the text of the role in asString()', () => {
      const prompt = createPromptComposition({
        id: 'by-role',
        components: [
          { role: 'system', components: [userComponent] },
          { role: 'user', components: [taskComponent] },
        ],
      }).build(data);

      expect(prompt.asString('system')).toBe('You are a doctor.');
      expect(prompt.asString('user')).toBe('Task: review');
      // @ts-expect-error a role is required
      expect(() => prompt.asString()).toThrow(
        'Composition "by-role" has role groups, so asString() needs a role.\n' +
          '> Use asString("system"), for example, or asMessages() for the whole prompt.',
      );
      // @ts-expect-error the composition has no assistant group
      expect(() => prompt.asString('assistant')).toThrow(
        /no "assistant" components.\n> Roles: system, user/,
      );
    });

    it('should keep the order of a conversation with the three roles', () => {
      const prompt = createPromptComposition({
        id: 'conversation',
        components: [
          { role: 'system', components: [userComponent] },
          { role: 'user', components: [taskComponent] },
          { role: 'assistant', components: [rulesComponent] },
          { role: 'user', components: [moreComponent] },
        ],
      }).build({ ...data, more: 'go on' });

      expect(prompt.asMessages()).toEqual([
        { role: 'system', content: 'You are a doctor.' },
        { role: 'user', content: 'Task: review' },
        { role: 'assistant', content: 'Rules: be brief' },
        { role: 'user', content: 'More: go on' },
      ]);
      expect(prompt.asString('user')).toBe('Task: review\nMore: go on');
      expect(prompt.asString('assistant')).toBe('Rules: be brief');
    });

    it('should take the system role in asString() without groups, and say when there are no roles', () => {
      const plain: PromptComposition = createPromptComposition({
        id: 'plain',
        components: [taskComponent],
      });
      const empty: PromptComposition = createPromptComposition({ id: 'empty', components: [] });

      expect(plain.build(data).asString('system')).toBe('Task: review');
      expect(() => empty.build({}).asString('system')).toThrow(
        'Composition "empty" has no "system" components.\n> Roles: (none)',
      );
    });

    it('should return new messages in each call, so changing one does not change the prompt', () => {
      const prompt = createPromptComposition({ id: 'copy', components: [taskComponent] }).build(
        data,
      );

      for (const message of prompt.asMessages()) {
        message.content = 'changed';
      }

      expect(prompt.asMessages()).toEqual([{ role: 'system', content: 'Task: review' }]);
    });

    it('should leave out a group whose components render empty', () => {
      const prompt = createPromptComposition({
        id: 'empty-group',
        components: [userComponent, { role: 'user', components: [noteComponent] }],
      }).build(data);

      expect(prompt.asMessages()).toEqual([{ role: 'system', content: 'You are a doctor.' }]);
      expect(prompt.asString('user')).toBe('');
    });

    it('should check patterns and duplicate keys across the groups', () => {
      const pattern = createCompositionPattern({
        id: 'ordered',
        components: [{ key: 'role' }, { key: 'task' }],
      });
      expect(() =>
        createPromptComposition({
          id: 'across',
          components: [{ role: 'user', components: [taskComponent] }, userComponent],
          pattern,
        }),
      ).toThrow('required order');

      expect(() =>
        createPromptComposition({
          id: 'duplicate',
          components: [userComponent, { role: 'user', components: [userComponent] }],
        }),
      ).toThrow('Duplicate component key "role"');
    });

    it.each<[string, unknown, string]>([
      ['no array', undefined, 'needs an array of components in components'],
      [
        'an undefined component',
        [userComponent, undefined],
        'components[1] of composition "bad" is not a component.\n> It is undefined',
      ],
      ['another value', ['role'], 'components[0] of composition "bad" is not a component'],
      [
        'an undefined component in a group',
        [{ role: 'user', components: [undefined] }],
        'components[0].components[0]',
      ],
      [
        'a group without components',
        [{ role: 'user', components: undefined }],
        'needs an array of components in components[0].components',
      ],
      ['a null component', [null], 'components[0] of composition "bad" is not a component'],
      ['an object without render()', [{ ...taskComponent, render: undefined }], 'not a component'],
      [
        'an unknown role',
        [{ role: 'developer', components: [] }],
        'Invalid role "developer" in components[0] of composition "bad".\n> Valid roles: system, user, assistant',
      ],
      ['no role', [{ components: [] }], 'Invalid role "undefined"'],
      [
        'an unknown group option',
        [{ role: 'user', components: [], key: 'x' }],
        'components[0] of composition "bad"',
      ],
      [
        'a nested group',
        [{ role: 'user', components: [{ role: 'user', components: [] }] }],
        'components[0].components[0] of composition "bad" is a role group inside another group.\n> Put every group in the components of the composition.',
      ],
    ])('should reject components with %s', (_name, components, message) => {
      expect(() =>
        createPromptComposition({ id: 'bad', components: components as ComposableComponent[] }),
      ).toThrow(message);
    });

    it('should expose its items, so another composition keeps the roles', () => {
      const source = createPromptComposition({
        id: 'source',
        components: [userComponent, { role: 'user', components: [taskComponent] }],
      });
      const copy = createPromptComposition({ id: 'copy', components: source.components });

      expect(copy.build(data).asMessages()).toEqual(source.build(data).asMessages());
    });

    it('should reject messageRoles, which role groups replace', () => {
      const config = {
        id: 'legacy',
        components: [taskComponent],
        messageRoles: { task: 'user' },
      };

      expect(() => createPromptComposition(config)).toThrow('Unknown option "messageRoles"');
    });
  });

  describe('context schema', () => {
    const language = z.enum(['English', 'Spanish']);
    const languageComponent = createPromptComponent({
      key: 'language',
      contextSchema: z.strictObject({ language }),
      template: ({ context }) => `Answer in ${context.language}. ${Object.keys(context).join()}`,
    });
    it('should give a component only the context fields that it declares', () => {
      const composition = createPromptComposition({
        id: 'typed-context',
        components: [languageComponent, taskComponent],
      });

      const context = { language: 'Spanish' as const, plan: 'free' };
      const prompt = composition.build({ task: 'help' }, { context });
      expect(prompt.asString()).toBe('Answer in Spanish. language\nTask: help');
      expect(Object.keys(composition.contextSchema.shape)).toEqual(['language']);
    });

    it('should throw when a context field is missing or invalid', () => {
      const composition = createPromptComposition({ id: 'ctx', components: [languageComponent] });

      // @ts-expect-error the context is required
      expect(() => composition.build({})).toThrow(
        /Validation failed for Context of composition "ctx"[^]*Path: language/,
      );
      expect(() =>
        // @ts-expect-error French is not an option
        composition.build({}, { context: { language: 'French' } }),
      ).toThrow('Path: language');
    });

    it('should expose the Zod error of the context as the cause', () => {
      const composition = createPromptComposition({ id: 'ctx', components: [languageComponent] });

      try {
        composition.build({}, { context: { language: 'French' as 'English' } });
        expect.unreachable();
      } catch (error) {
        expect((error as Error).cause).toBeInstanceOf(z.ZodError);
      }
    });

    it('should apply the rules between the context fields of a component', () => {
      const route = createPromptComponent({
        key: 'route',
        contextSchema: z
          .object({ from: z.string(), to: z.string() })
          .refine(({ from, to }) => from !== to, 'Must differ'),
        template: ({ context }) => `${context.from}-${context.to}`,
      });
      const { build } = createPromptComposition({ id: 'rule', components: [route] });

      expect(build({}, { context: { from: 'a', to: 'b' } }).asString()).toBe('a-b');
      expect(() => build({}, { context: { from: 'a', to: 'a' } })).toThrow(
        /Validation failed for Context of Component "route"[^]*Must differ/,
      );
    });

    it('should apply defaults and transforms once', () => {
      const composition = createPromptComposition({
        id: 'defaults',
        components: [
          createPromptComponent({
            key: 'tone',
            contextSchema: z.object({
              tone: z
                .string()
                .default('neutral')
                .transform((tone) => `${tone}!`),
            }),
            template: ({ context }) => context.tone,
          }),
        ],
      });

      expect(composition.build().asString()).toBe('neutral!');
    });

    it('should share a context field only through the same schema', () => {
      const withField = (key: string, schema: z.ZodType) =>
        createPromptComponent({
          key,
          contextSchema: z.object({ language: schema }),
          template: ({ context }) => String(context.language),
        });

      expect(
        createPromptComposition({
          id: 'shared',
          components: [withField('a', language), withField('b', language)],
        })
          .build({}, { context: { language: 'English' } })
          .asString(),
      ).toBe('English\nEnglish');
      expect(() =>
        createPromptComposition({
          id: 'conflict',
          components: [withField('a', language), withField('b', z.string())],
        }),
      ).toThrow('Context field "language" has different schemas in components "a" and "b"');
    });

    it('should reject a component of a version without contextSchema', () => {
      const legacy: unknown = { ...taskComponent, contextSchema: undefined };

      expect(() =>
        createPromptComposition({ id: 'legacy', components: [legacy as ComposableComponent] }),
      ).toThrow('createPromptComponent() of this version of promptype');
    });

    it('should ignore the context when no component declares it', () => {
      const composition = createPromptComposition({ id: 'none', components: [taskComponent] });

      expect(
        composition.build({ task: 'help' }, { context: { language: 'Spanish' } }).asString(),
      ).toBe('Task: help');
      expect(composition.contextSchema.shape).toEqual({});
    });
  });

  it('should build without data when no field is required', () => {
    const composition = createPromptComposition({
      id: 'static',
      components: [createPromptComponent({ key: 'notice', template: 'Be brief.' })],
    });

    expect(composition.build().asString()).toBe('Be brief.');
  });

  it('should list the missing fields when build() gets no data', () => {
    const composition = createPromptComposition({ id: 'needs-data', components: [userComponent] });

    // @ts-expect-error role is required
    expect(() => composition.build()).toThrow('Path: role');
  });

  it('should reject an unknown option of build()', () => {
    const composition = createPromptComposition({ id: 'options', components: [userComponent] });
    const options = { contxt: { plan: 'free' } };

    expect(() => composition.build({ role: 'doctor' }, options as object)).toThrow(
      'Unknown option "contxt" in build() of composition "options"',
    );
  });
});
