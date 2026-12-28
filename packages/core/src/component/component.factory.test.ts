import { z } from 'zod';
import { createPromptComponent } from './component.factory';

describe('createPromptComponent', () => {
  it('should expose its configuration', () => {
    const schema = z.object({ name: z.string() });
    const component = createPromptComponent({
      key: 'test-component',
      schema,
      template: 'Hello {{name}}',
      description: 'A greeting component',
    });

    expect(component.key).toBe('test-component');
    expect(component.schema).toBe(schema);
    expect(component.template).toBe('Hello {{name}}');
    expect(component.description).toBe('A greeting component');
  });

  describe('unknown options', () => {
    it('should reject a removed option passed through a non-literal config', () => {
      const legacyConfig = {
        key: 'rules',
        template: 'Q: {{q}}',
        validation: { forbidden: ['diagnose'] },
      };

      expect(() => createPromptComponent(legacyConfig)).toThrow(
        '[Promptype] Unknown option "validation" in component "rules".\n' +
          '> Valid options: key, schema, contextSchema, template, optimizer, description.',
      );
    });

    it('should reject a misspelled option', () => {
      const config = { key: 'greeting', template: 'Hi', descripton: 'typo' };

      expect(() => createPromptComponent(config)).toThrow(/Unknown option "descripton"/);
    });
  });

  describe('component key validation', () => {
    it.each(['user', 'UserProfile', 'user-profile', 'user_settings', 'user123'])(
      'should accept the key %s',
      (key) => {
        expect(createPromptComponent({ key, template: 'test' }).key).toBe(key);
      },
    );

    it('should reject keys starting with a number', () => {
      expect(() =>
        createPromptComponent({
          key: '123user',
          template: 'test',
        }),
      ).toThrow('Invalid component key "123user". Keys must start with a letter');
    });

    it('should reject keys starting with hyphen', () => {
      expect(() =>
        createPromptComponent({
          key: '-user',
          template: 'test',
        }),
      ).toThrow('Invalid component key "-user". Keys must start with a letter');
    });

    it('should reject keys with spaces', () => {
      expect(() =>
        createPromptComponent({
          key: 'user profile',
          template: 'test',
        }),
      ).toThrow('Invalid component key "user profile". Keys must start with a letter');
    });

    it('should reject keys with special characters', () => {
      expect(() =>
        createPromptComponent({
          key: 'user@profile',
          template: 'test',
        }),
      ).toThrow('Invalid component key "user@profile". Keys must start with a letter');
    });

    it('should reject keys with dots', () => {
      expect(() =>
        createPromptComponent({
          key: 'user.profile',
          template: 'test',
        }),
      ).toThrow('Invalid component key "user.profile". Keys must start with a letter');
    });
  });

  describe('error messages with description', () => {
    it('should include description in validation error when provided', () => {
      const component = createPromptComponent({
        key: 'user-component',
        schema: z.object({
          age: z.number(),
        }),
        template: 'Age: {{age}}',
        description: 'Renders user age information',
      });

      expect(() => component.render({ age: 'invalid' as unknown as number })).toThrow(
        'Component "user-component" (Renders user age information)',
      );
    });

    it('should not include description in validation error when not provided', () => {
      const component = createPromptComponent({
        key: 'user-component',
        schema: z.object({
          age: z.number(),
        }),
        template: 'Age: {{age}}',
      });

      expect(() => component.render({ age: 'invalid' as unknown as number })).toThrow(
        'Component "user-component"',
      );
      expect(() => component.render({ age: 'invalid' as unknown as number })).not.toThrow(/\(/);
    });
  });

  it('should render template with data', () => {
    const component = createPromptComponent({
      key: 'render-test',
      schema: z.object({
        greeting: z.string(),
        name: z.string(),
      }),
      template: '{{greeting}}, {{name}}!',
    });

    const result = component.render({ greeting: 'Hello', name: 'World' });
    expect(result.content).toBe('Hello, World!');
  });

  it('should render with whitespace in template placeholders', () => {
    const component = createPromptComponent({
      key: 'whitespace-test',
      schema: z.object({
        value: z.string(),
      }),
      template: 'Value: {{ value }}',
    });

    const result = component.render({ value: 'test' });
    expect(result.content).toBe('Value: test');
  });

  describe('placeholder checks at creation', () => {
    it('should reject a placeholder that does not match any schema field', () => {
      expect(() =>
        createPromptComponent({
          key: 'typo',
          schema: z.object({ name: z.string() }),
          template: 'Hello {{nmae}}',
        }),
      ).toThrow(
        '[Promptype] Placeholder "{{nmae}}" in component "typo" does not match any schema field.\n' +
          '> Schema fields: name.',
      );
    });

    it('should reject placeholders in a component without a schema', () => {
      expect(() => createPromptComponent({ key: 'static', template: 'Hi {{name}}' })).toThrow(
        /> Schema fields: \(none\)\./,
      );
    });

    it('should reject an optional field without a default', () => {
      expect(() =>
        createPromptComponent({
          key: 'task',
          schema: z.object({ note: z.string().optional() }),
          template: 'Note: {{note}}',
        }),
      ).toThrow(
        '[Promptype] Placeholder "{{note}}" in component "task" uses an optional field without a default.\n' +
          "> Add a default to the schema, for example: note: z.string().optional().default('')",
      );
    });

    it('should reject a nullable field without a default', () => {
      expect(() =>
        createPromptComponent({
          key: 'task',
          schema: z.object({ note: z.string().nullable() }),
          template: 'Note: {{input.note}}',
        }),
      ).toThrow(/uses a field that accepts null, which would render empty/);
    });

    it('should reject a nullable field even when it has a default', () => {
      expect(() =>
        createPromptComponent({
          key: 'task',
          schema: z.object({ note: z.string().nullable().default('none') }),
          template: 'Note: {{note}}',
        }),
      ).toThrow(/A default does not replace null/);
    });

    it('should detect optional fields that only an absent key leaves undefined', () => {
      expect(() =>
        createPromptComponent({
          key: 'task',
          schema: z.object({
            note: z
              .string()
              .optional()
              .refine((value) => value !== undefined),
          }),
          template: 'Note: {{note}}',
        }),
      ).toThrow(/uses an optional field without a default/);
    });

    it.each(['{{}}', '{{ }}', '{{na me}}', '{{name}', 'Hi }} {{name}}', '{{#if name}}Hi{{/if}}'])(
      'should reject leftover braces in %s',
      (template) => {
        expect(() =>
          createPromptComponent({
            key: 'braces',
            schema: z.object({ name: z.string() }),
            template,
          }),
        ).toThrow(/which is not a valid placeholder/);
      },
    );

    it('should render the default of an optional field when it is absent', () => {
      const component = createPromptComponent({
        key: 'task',
        schema: z.object({
          task: z.string(),
          note: z.string().optional().default('none'),
        }),
        template: 'Task: {{task}}. Note: {{note}}',
      });

      expect(component.render({ task: 'review' }).content).toBe('Task: review. Note: none');
    });

    it('should not check optional fields used by function templates', () => {
      const component = createPromptComponent({
        key: 'task',
        schema: z.object({ note: z.string().optional() }),
        template: ({ input }) => (input.note ? `Note: ${input.note}` : ''),
      });

      expect(component.render({}).content).toBe('');
    });
  });

  describe('single-pass rendering', () => {
    it('should insert values literally, without replacement patterns', () => {
      const component = createPromptComponent({
        key: 'price',
        schema: z.object({ text: z.string() }),
        template: 'Text: {{text}}',
      });

      expect(component.render({ text: "costs $$5 and $& or $' too" }).content).toBe(
        "Text: costs $$5 and $& or $' too",
      );
    });

    it('should not substitute placeholders that appear inside values', () => {
      const component = createPromptComponent({
        key: 'pair',
        schema: z.object({ a: z.string(), b: z.string() }),
        template: 'A: {{a}} B: {{b}}',
      });

      expect(component.render({ a: '{{b}}', b: 'SECRET' }).content).toBe('A: {{b}} B: SECRET');
    });

    it('should fall back to the input value without an optimizer', () => {
      const component = createPromptComponent({
        key: 'no-optimizer',
        schema: z.object({ users: z.array(z.string()), toString: z.string() }),
        template: 'Users: {{optimized.users}} / {{optimized.toString}}',
      });

      expect(component.render({ users: ['Ana'], toString: 'own' }).content).toBe(
        'Users: ["Ana"] / own',
      );
    });

    it('should resolve keys with regex characters literally', () => {
      const component = createPromptComponent({
        key: 'special-keys',
        schema: z.object({ 'a+b': z.string(), a: z.string() }),
        template: '{{a+b}} / {{a}}',
      });

      expect(component.render({ 'a+b': 'sum', a: 'plain' }).content).toBe('sum / plain');
    });
  });

  it('should work without inputSchema (optional)', () => {
    const component = createPromptComponent({
      key: 'no-schema-test',
      template: 'Static content',
    });

    expect(component.key).toBe('no-schema-test');
    expect(component.render({}).content).toBe('Static content');
  });

  it('should use function template', () => {
    const component = createPromptComponent({
      key: 'function-template',
      schema: z.object({
        name: z.string(),
        age: z.number(),
      }),
      template: ({ input }) => `${input.name} is ${String(input.age)} years old`,
    });

    const result = component.render({ name: 'Alice', age: 30 });
    expect(result.content).toBe('Alice is 30 years old');
  });

  it('should pass the input and the context to a function template', () => {
    const component = createPromptComponent({
      key: 'context-template',
      schema: z.object({ name: z.string() }),
      contextSchema: z.object({ greeting: z.string().default('Hi') }),
      template: ({ input, context }) => `${context.greeting}, ${input.name}`,
    });

    expect(component.render({ name: 'Bob' }, { greeting: 'Hello' }).content).toBe('Hello, Bob');
    expect(component.render({ name: 'Bob' }).content).toBe('Hi, Bob');
  });

  it('should name the component when the input is not valid', () => {
    const component = createPromptComponent({
      key: 'my-component',
      schema: z.object({ required: z.string() }),
      template: 'Value: {{required}}',
    });

    expect(() => component.render({} as { required: string })).toThrow(
      '[Promptype] Validation failed for Component "my-component"\n' +
        '\n  Issue 1:\n    Path: required\n',
    );
  });

  it('should handle multiple replacements of same variable', () => {
    const component = createPromptComponent({
      key: 'multiple-test',
      schema: z.object({
        name: z.string(),
      }),
      template: '{{name}} and {{name}} again',
    });

    const result = component.render({ name: 'Test' });
    expect(result.content).toBe('Test and Test again');
  });

  it('should convert non-string values to strings in template', () => {
    const component = createPromptComponent({
      key: 'conversion-test',
      schema: z.object({
        count: z.number(),
        active: z.boolean(),
      }),
      template: 'Count: {{count}}, Active: {{active}}',
    });

    const result = component.render({ count: 42, active: true });
    expect(result.content).toBe('Count: 42, Active: true');
  });

  describe('optimizer integration', () => {
    it('should optimize the parsed values, not the original input', () => {
      const component = createPromptComponent({
        key: 'data',
        schema: z.object({ data: z.object({ n: z.string().transform((n) => Number(n) + 1) }) }),
        template: '{{optimized.data}}',
        optimizer: { toon: true },
      });

      expect(component.render({ data: { n: '1' } }).content).toBe('n: 2');
    });

    it('should leave out of the optimized values an object without a JSON form', () => {
      const component = createPromptComponent({
        key: 'data',
        schema: z.object({ data: z.custom<object>() }),
        template: ({ optimized }) => Object.keys(optimized).join() || 'none',
        optimizer: { toon: true },
      });

      expect(component.render({ data: { toJSON: () => undefined } }).content).toBe('none');
    });

    it('should show the reason when the conversion throws a value that is not an Error', () => {
      const component = createPromptComponent({
        key: 'data',
        schema: z.object({ data: z.looseObject({}) }),
        template: '{{data}}',
      });
      const toJSON = () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- code of the user can do it
        throw 'boom';
      };

      expect(() => component.render({ data: { toJSON } })).toThrow(
        'cannot convert its input to text.\n> boom\n',
      );
    });

    it('should render with optimizer using function template', () => {
      const component = createPromptComponent({
        key: 'users-optimized',
        schema: z.object({
          users: z.array(
            z.object({
              id: z.number(),
              name: z.string(),
              role: z.string(),
            }),
          ),
        }),
        optimizer: { toon: true },
        template: ({ input, optimized }) => `
Users (${String(input.users.length)} total):
${optimized.users ?? 'No optimization'}
        `,
      });

      const result = component.render({
        users: [
          { id: 1, name: 'Alice', role: 'admin' },
          { id: 2, name: 'Bob', role: 'user' },
        ],
      });

      expect(result.content).toBe(
        '\nUsers (2 total):\n[2]{id,name,role}:\n  1,Alice,admin\n  2,Bob,user\n        ',
      );
    });

    it('should render with optimizer using string template', () => {
      const component = createPromptComponent({
        key: 'config-optimized',
        schema: z.object({
          config: z.object({
            theme: z.string(),
            language: z.string(),
          }),
        }),
        optimizer: { toon: true },
        template: 'Configuration:\n{{optimized.config}}',
      });

      const result = component.render({
        config: { theme: 'dark', language: 'en' },
      });

      expect(result.content).toBe('Configuration:\ntheme: dark\nlanguage: en');
    });

    it('should handle mixed optimized and non-optimized data', () => {
      const component = createPromptComponent({
        key: 'mixed-data',
        schema: z.object({
          title: z.string(),
          users: z.array(
            z.object({
              id: z.number(),
              name: z.string(),
            }),
          ),
        }),
        optimizer: { toon: true },
        template: ({ input, optimized }) => `
Title: ${input.title}
Users:
${optimized.users ?? 'none'}
        `,
      });

      const result = component.render({
        title: 'Team Members',
        users: [
          { id: 1, name: 'Alice' },
          { id: 2, name: 'Bob' },
        ],
      });

      expect(result.content).toBe(
        '\nTitle: Team Members\nUsers:\n[2]{id,name}:\n  1,Alice\n  2,Bob\n        ',
      );
    });

    it('should render without optimizer when not configured', () => {
      const component = createPromptComponent({
        key: 'no-optimizer',
        schema: z.object({
          users: z.array(z.object({ id: z.number(), name: z.string() })),
        }),
        template: ({ input, optimized }) => {
          const optimizedData = optimized.users;
          return optimizedData
            ? `Optimized: ${optimizedData}`
            : `Raw: ${JSON.stringify(input.users)}`;
        },
      });

      const result = component.render({
        users: [{ id: 1, name: 'Alice' }],
      });

      expect(result.content).toBe('Raw: [{"id":1,"name":"Alice"}]');
    });

    it('should not optimize primitive values', () => {
      const component = createPromptComponent({
        key: 'primitives-only',
        schema: z.object({
          name: z.string(),
          age: z.number(),
        }),
        optimizer: { toon: true },
        template: ({ optimized }) => {
          const nameOpt = optimized.name;
          const ageOpt = optimized.age;
          return `
Name optimized: ${nameOpt ? 'yes' : 'no'}
Age optimized: ${ageOpt ? 'yes' : 'no'}
        `;
        },
      });

      const result = component.render({ name: 'Alice', age: 30 });

      expect(result.content).toBe('\nName optimized: no\nAge optimized: no\n        ');
    });

    it('should handle empty arrays', () => {
      const component = createPromptComponent({
        key: 'empty-array',
        schema: z.object({
          users: z.array(z.object({ id: z.number() })),
        }),
        optimizer: { toon: true },
        template: ({ optimized }) => `Users: ${optimized.users ?? 'none'}`,
      });

      const result = component.render({ users: [] });

      expect(result.content).toBe('Users: none');
    });

    it('should support backward compatible string templates', () => {
      const component = createPromptComponent({
        key: 'backward-compatible',
        schema: z.object({
          name: z.string(),
          users: z.array(z.object({ id: z.number(), name: z.string() })),
        }),
        optimizer: { toon: true },
        template: 'Hello {{name}}, users: {{optimized.users}}',
      });

      const result = component.render({
        name: 'Admin',
        users: [{ id: 1, name: 'Alice' }],
      });

      expect(result.content).toBe('Hello Admin, users: [1]{id,name}:\n  1,Alice');
    });
  });

  describe('optimization metadata', () => {
    it('should include optimization metadata when optimizer is configured', () => {
      const component = createPromptComponent({
        key: 'with-optimizer',
        schema: z.object({
          users: z.array(z.object({ id: z.number(), name: z.string() })),
        }),
        optimizer: { toon: true },
        template: ({ optimized }) => `Users:\n${optimized.users}`,
      });

      const result = component.render({
        users: [
          { id: 1, name: 'Alice' },
          { id: 2, name: 'Bob' },
        ],
      });

      // Exact shape: no token metrics in optimization metadata
      expect(result.metadata.optimization).toEqual({ keysOptimized: ['users'] });
    });

    it('should not include optimization metadata when optimizer is not configured', () => {
      const component = createPromptComponent({
        key: 'no-optimizer',
        schema: z.object({
          name: z.string(),
        }),
        template: 'Hello {{name}}',
      });

      const result = component.render({ name: 'Alice' });

      expect(result.metadata.optimization).toBeUndefined();
    });

    it('should have empty keysOptimized when no fields are optimizable', () => {
      const component = createPromptComponent({
        key: 'primitives-only',
        schema: z.object({
          name: z.string(),
          age: z.number(),
        }),
        optimizer: { toon: true },
        template: '{{name}} is {{age}} years old',
      });

      const result = component.render({ name: 'Alice', age: 30 });

      expect(result.metadata.optimization).toEqual({ keysOptimized: [] });
    });
  });

  describe('edge cases: template rendering', () => {
    it('should render empty string template', () => {
      const component = createPromptComponent({
        key: 'empty-template',
        template: '',
      });

      const result = component.render({});
      expect(result.content).toBe('');
    });

    it('should reject unmatched placeholders when the component is created', () => {
      expect(() =>
        createPromptComponent({
          key: 'unmatched-placeholder',
          schema: z.object({ name: z.string() }),
          template: 'Hello {{name}}, your {{nonExistent}} is here',
        }),
      ).toThrow(/Placeholder "{{nonExistent}}" in component "unmatched-placeholder"/);
    });

    it('should handle empty string values (not null/undefined)', () => {
      const component = createPromptComponent({
        key: 'empty-string',
        schema: z.object({
          name: z.string(),
          description: z.string(),
        }),
        template: 'Name: {{name}}, Description: {{description}}',
      });

      const result = component.render({ name: 'Test', description: '' });
      expect(result.content).toBe('Name: Test, Description: ');
    });

    it('should render bigint and symbol values as text', () => {
      const component = createPromptComponent({
        key: 'special-values',
        schema: z.object({
          count: z.bigint(),
          marker: z.symbol(),
        }),
        template: 'Count: {{count}}, Marker: {{marker}}',
      });

      const result = component.render({
        count: 10n,
        marker: Symbol('tag'),
      });
      expect(result.content).toBe('Count: 10, Marker: Symbol(tag)');
    });

    it.each([
      ['null', null],
      ['undefined', undefined],
      ['a function', () => 'secret source'],
      ['an object without a JSON form', { toJSON: () => undefined }],
    ])('should reject a transform that returns %s instead of leaving a blank', (_name, value) => {
      const schema = z.object({
        plan: z.string().transform((plan) => (plan === 'none' ? value : plan)),
      });
      const component = createPromptComponent({ key: 'plan', schema, template: 'Plan: {{plan}}' });

      expect(component.render({ plan: 'free' }).content).toBe('Plan: free');
      expect(() => component.render({ plan: 'none' })).toThrow(
        '[Promptype] Component "plan" cannot convert its input to text.\n' +
          '> The value of "{{plan}}" has no text form (null, undefined or a function, for example) and would render empty.',
      );
    });

    it('should reject a schema field named __proto__', () => {
      const schema = z.object({ ['__proto__']: z.string() });

      const message =
        'Component "user" has a schema field named "__proto__", which JavaScript reserves.\n> Rename the field.';

      expect(() => createPromptComponent({ key: 'user', schema, template: 'Hi' })).toThrow(message);
      expect(() =>
        createPromptComponent({ key: 'user', contextSchema: schema, template: () => 'Hi' }),
      ).toThrow(message);
    });

    it("should render boolean false as 'false' string", () => {
      const component = createPromptComponent({
        key: 'boolean-false',
        schema: z.object({
          active: z.boolean(),
          premium: z.boolean(),
        }),
        template: 'Active: {{active}}, Premium: {{premium}}',
      });

      const result = component.render({ active: false, premium: true });
      expect(result.content).toBe('Active: false, Premium: true');
    });

    it("should render zero as '0' not empty string", () => {
      const component = createPromptComponent({
        key: 'zero-value',
        schema: z.object({
          count: z.number(),
          balance: z.number(),
        }),
        template: 'Count: {{count}}, Balance: {{balance}}',
      });

      const result = component.render({ count: 0, balance: 0 });
      expect(result.content).toBe('Count: 0, Balance: 0');
    });

    it('should stringify arrays in string templates', () => {
      const component = createPromptComponent({
        key: 'array-stringify',
        schema: z.object({
          tags: z.array(z.string()),
        }),
        template: 'Tags: {{tags}}',
      });

      const result = component.render({ tags: ['typescript', 'zod', 'ai'] });
      // Arrays convert to JSON representation
      expect(result.content).toBe('Tags: ["typescript","zod","ai"]');
    });

    it('should stringify objects as JSON in string templates', () => {
      const component = createPromptComponent({
        key: 'object-stringify',
        schema: z.object({
          user: z.object({ name: z.string() }),
        }),
        template: 'User: {{user}}',
      });

      const result = component.render({ user: { name: 'Alice' } });
      expect(result.content).toBe('User: {"name":"Alice"}');
    });

    it('should handle multiple consecutive placeholders without spaces', () => {
      const component = createPromptComponent({
        key: 'consecutive-placeholders',
        schema: z.object({
          first: z.string(),
          last: z.string(),
        }),
        template: '{{first}}{{last}}',
      });

      const result = component.render({ first: 'John', last: 'Doe' });
      expect(result.content).toBe('JohnDoe');
    });

    it('should accept finite numbers including negatives and decimals', () => {
      const component = createPromptComponent({
        key: 'finite-numbers',
        schema: z.object({
          negative: z.number(),
          decimal: z.number(),
          zero: z.number(),
        }),
        template: 'Neg: {{negative}}, Dec: {{decimal}}, Zero: {{zero}}',
      });

      const result = component.render({
        negative: -42,
        decimal: 3.14159,
        zero: 0,
      });
      expect(result.content).toBe('Neg: -42, Dec: 3.14159, Zero: 0');
    });
  });

  describe('edge cases: schema validation', () => {
    it('should work with schema transforms', () => {
      const component = createPromptComponent({
        key: 'with-transform',
        schema: z.object({
          email: z.string().transform((val) => val.toLowerCase()),
        }),
        template: 'Email: {{email}}',
      });

      const result = component.render({ email: 'USER@EXAMPLE.COM' });
      expect(result.content).toBe('Email: user@example.com');
    });

    it('should apply default values from schema', () => {
      const component = createPromptComponent({
        key: 'with-defaults',
        schema: z.object({
          name: z.string(),
          role: z.string().default('user'),
        }),
        template: '{{name}} ({{role}})',
      });

      const result = component.render({ name: 'Alice' });
      expect(result.content).toBe('Alice (user)');
    });

    it('should work with coercion', () => {
      const component = createPromptComponent({
        key: 'with-coercion',
        schema: z.object({
          age: z.coerce.number(),
          active: z.coerce.boolean(),
        }),
        template: 'Age: {{age}}, Active: {{active}}',
      });

      const result = component.render({ age: '25', active: 1 });
      expect(result.content).toBe('Age: 25, Active: true');
    });

    it('should render the preprocessed value, and reject it when it is not valid', () => {
      const component = createPromptComponent({
        key: 'preprocess-validation',
        schema: z.object({
          value: z.preprocess(
            (val) => (typeof val === 'string' ? val.trim() : val),
            z.string().min(1, 'Cannot be empty after trimming'),
          ),
        }),
        template: 'Value: {{value}}',
      });

      expect(component.render({ value: '  test  ' }).content).toBe('Value: test');
      expect(() => component.render({ value: '   ' })).toThrow('Cannot be empty after trimming');
    });
  });

  describe('edge cases: function templates', () => {
    it('should safely access non-existent optimized keys', () => {
      const component = createPromptComponent({
        key: 'safe-optimized-access',
        schema: z.object({ name: z.string() }),
        optimizer: { toon: true },
        template: ({ input, optimized }) => {
          const opt = (optimized as Record<string, string | undefined>)['nonExistent'];
          return opt ? `Optimized: ${opt}` : `Raw: ${input.name}`;
        },
      });

      const result = component.render({ name: 'Alice' });
      expect(result.content).toBe('Raw: Alice');
    });

    it('should handle function template returning empty string', () => {
      const component = createPromptComponent({
        key: 'function-empty',
        schema: z.object({ name: z.string() }),
        template: () => '',
      });

      const result = component.render({ name: 'Alice' });
      expect(result.content).toBe('');
    });

    it('should handle multiline function template output', () => {
      const component = createPromptComponent({
        key: 'multiline-function',
        schema: z.object({ name: z.string(), items: z.array(z.string()) }),
        template: ({ input }) => {
          return `Name: ${input.name}
Items:
${input.items.map((item) => `- ${item}`).join('\n')}`;
        },
      });

      const result = component.render({
        name: 'Shopping',
        items: ['milk', 'bread', 'eggs'],
      });
      expect(result.content).toBe('Name: Shopping\nItems:\n- milk\n- bread\n- eggs');
    });
  });

  describe('values without an obvious text form', () => {
    it.each([
      ['a date', '{{value}}', z.date(), new Date(0), '1970-01-01T00:00:00.000Z'],
      ['a map', '{{value}}', z.map(z.string(), z.number()), new Map([['a', 1]]), '{"a":1}'],
      ['a set', '{{value}}', z.set(z.string()), new Set(['a']), '["a"]'],
      ['an empty object with the optimizer', '{{optimized.value}}', z.object({}), {}, '{}'],
    ])('should render %s', (_name, template, schema, value, expected) => {
      const component = createPromptComponent({
        key: 'value',
        schema: z.object({ value: schema }),
        template,
        optimizer: { toon: true },
      });

      expect(component.render({ value }).content).toBe(expected);
    });

    it.each([true, false])(
      'should name the component when a value cannot be converted (toon: %s)',
      (toon) => {
        const component = createPromptComponent({
          key: 'total',
          schema: z.object({ data: z.object({ n: z.bigint() }) }),
          template: '{{data}}',
          optimizer: { toon },
        });

        expect(() => component.render({ data: { n: 1n } })).toThrow(
          /Component "total" cannot convert its input to text/,
        );
      },
    );
  });

  describe('configuration checks for JavaScript callers', () => {
    it.each([
      [{ template: 'x' }, /Invalid component key "undefined"/],
      [{ key: ['ab'], template: 'x' }, /Invalid component key/],
      [{ key: 'a' }, /Component "a" needs a template\.\n> Use a string or a function\./],
      [
        { key: 'a', template: 'x', optimizer: { toom: true } },
        /Unknown option "toom" in optimizer of component "a"/,
      ],
    ])('should reject %j', (config, message) => {
      expect(() => createPromptComponent(config as never)).toThrow(message);
    });
  });

  it('should accept transforms and preprocessors that throw with missing values', () => {
    const trim = (value: unknown) => (value as string).trim();
    const component = createPromptComponent({
      key: 'trimmed',
      schema: z.object({ a: z.preprocess(trim, z.string()), b: z.any().transform(trim) }),
      template: '{{a}}{{b}}',
    });

    expect(component.render({ a: ' x ', b: ' y ' }).content).toBe('xy');
  });

  it('should reject templates that do not return a string', () => {
    const component = createPromptComponent({
      key: 'late',
      template: (() => Promise.resolve('text')) as never,
    });

    expect(() => component.render({})).toThrow(/component "late" must return a string/);
  });

  it('should expose the Zod error as the cause of a validation error', () => {
    const component = createPromptComponent({
      key: 'a',
      schema: z.object({ a: z.string() }),
      template: '{{a}}',
    });

    try {
      component.render({ a: 1 as unknown as string });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).toContain('Validation failed for Component "a"\n');
      expect((error as Error).cause).toBeInstanceOf(z.ZodError);
    }
  });

  it.each(['toString', 'constructor', '__proto__', 'hasOwnProperty'])(
    'should not take the inherited member %s for a schema field',
    (name) => {
      expect(() =>
        createPromptComponent({
          key: 'inherited',
          schema: z.object({ other: z.string() }),
          template: `{{${name}}}`,
        }),
      ).toThrow(/does not match any schema field/);
    },
  );

  it('should give a function template the parsed input, with transforms and defaults applied', () => {
    const component = createPromptComponent({
      key: 'parsed',
      schema: z.object({
        length: z.string().transform((value) => value.length),
        note: z.string().default('none'),
      }),
      template: ({ input }) => JSON.stringify(input),
    });

    expect(component.render({ length: 'abcd' }).content).toBe('{"length":4,"note":"none"}');
  });

  it('should give a component without a schema an empty input', () => {
    const component = createPromptComponent({
      key: 'static',
      template: ({ input }) => JSON.stringify(input),
    });

    expect(component.render({ extra: 1 } as never).content).toBe('{}');
  });

  it('should explain a circular input without quoting its keys', () => {
    const component = createPromptComponent({
      key: 'circular',
      schema: z.object({ data: z.looseObject({}) }),
      template: '{{data}}',
    });
    const data: Record<string, unknown> = { secretKey: 1 };
    data['self'] = data;

    try {
      component.render({ data });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).toBe(
        '[Promptype] Component "circular" cannot convert its input to text.\n' +
          '> Converting circular structure to JSON\n' +
          '> Use values that JSON supports, or convert them in the schema with .transform().',
      );
      expect((error as Error).cause).toBeInstanceOf(TypeError);
    }
  });

  it('should apply the replacer of the TOON options', () => {
    const component = createPromptComponent({
      key: 'replacer',
      schema: z.object({ rows: z.array(z.object({ a: z.number() })) }),
      optimizer: { toon: { replacer: (key, value) => (key === 'a' ? Number(value) + 1 : value) } },
      template: '{{optimized.rows}}',
    });

    expect(component.render({ rows: [{ a: 1 }] }).content).toBe('[1]{a}:\n  2');
  });

  it('should not run the replacer of the TOON options when the component is created', () => {
    const replacer = vi.fn((_key: string, value: unknown) => value);

    createPromptComponent({ key: 'replacer', optimizer: { toon: { replacer } }, template: 'x' });

    expect(replacer).not.toHaveBeenCalled();
  });

  it('should render without data when no field is required', () => {
    expect(createPromptComponent({ key: 'notice', template: 'Be brief.' }).render().content).toBe(
      'Be brief.',
    );
  });

  it('should throw when a template reads the context without a contextSchema', () => {
    const template = ({ context }: { context?: { language?: string } }) =>
      `Answer in ${String(context?.language)}.`;
    const component = createPromptComponent({
      key: 'language',
      template: template as () => string,
    });

    expect(() => component.render()).toThrow(
      'component "language" reads the context without a contextSchema',
    );
  });

  it('should validate the context with contextSchema', () => {
    const component = createPromptComponent({
      key: 'language',
      contextSchema: z.object({ language: z.string() }),
      template: ({ context }) => `Answer in ${context.language}.`,
    });

    expect(component.render({}, { language: 'Spanish' }).content).toBe('Answer in Spanish.');
    // @ts-expect-error the context is required
    expect(() => component.render()).toThrow(
      'Validation failed for Context of Component "language"',
    );
  });

  describe('advice in the errors', () => {
    const create = (template: string, note: z.ZodType = z.string()) =>
      createPromptComponent({ key: 'a', schema: z.object({ note, task: z.string() }), template });

    it.each([
      [
        'an invalid placeholder',
        () => create('{{#if note}}'),
        '> Placeholders look like {{key}}, {{input.key}} or {{optimized.key}}, with a schema field as key.\n' +
          '> To show literal braces or conditional text, use a function template.',
      ],
      [
        'an unknown field',
        () => create('{{nota}}'),
        '> Schema fields: note, task.\n> Fix the placeholder name or add the field to the schema.',
      ],
      [
        'an optional field',
        () => create('{{note}}', z.string().optional()),
        '> Or use a function template to omit the text when the value is absent.',
      ],
      [
        'a nullable field',
        () => create('{{note}}', z.string().nullable()),
        '> Or use a function template to omit the text when the value is null.',
      ],
      [
        'an invalid key',
        () => createPromptComponent({ key: '1', template: 'x' }),
        'Examples: "user", "user-profile", "user_settings", "UserInfo"',
      ],
      [
        'an async template',
        () => createPromptComponent({ key: 'a', template: (() => 5) as never }).render(),
        '> Async templates are not supported: load the data first and pass it as input or context.',
      ],
      [
        'an undeclared context',
        () =>
          createPromptComponent({
            key: 'a',
            template: ((params: { context: unknown }) => String(params.context)) as never,
          }).render(),
        '> Declare the fields that it uses, for example: contextSchema: z.object({ language: z.string() })',
      ],
    ])('should explain how to fix %s', (_name, run, advice) => {
      expect(run).toThrow(advice);
    });
  });

  it('should name the component when a date is not valid', () => {
    const component = createPromptComponent({
      key: 'due',
      schema: z.object({ date: z.string().transform((date) => new Date(date)) }),
      template: 'Due: {{date}}',
    });

    expect(component.render({ date: '2026-01-02' }).content).toBe('Due: 2026-01-02T00:00:00.000Z');
    expect(() => component.render({ date: 'soon' })).toThrow(
      'Component "due" cannot convert its input to text',
    );
  });

  it('should name the component and the field when its schema is async', () => {
    const component = createPromptComponent({
      key: 'user',
      schema: z.object({
        name: z.string(),
        email: z.string().refine(async () => Promise.resolve(true)),
      }),
      template: '{{name}} {{email}}',
    });

    expect(() => component.render({ name: 'Ana', email: 'x' })).toThrow(
      '[Promptype] Validation could not run for Component "user", in the field "email".',
    );
  });

  it('should let an error of a function template through', () => {
    const failure = new Error('template failed');
    const component = createPromptComponent({
      key: 'failing',
      template: () => {
        throw failure;
      },
    });

    expect(() => component.render()).toThrow(failure);
  });
});
