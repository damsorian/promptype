import { z } from 'zod';
import { Promptype } from './registry.class';
import type { PromptComposition } from '../composition/composition.types';
import { createPromptComposition } from '../composition/composition.factory';
import { createPromptComponent } from '../component/component.factory';

describe('Promptype', () => {
  const roleComponent = createPromptComponent({
    key: 'role',
    schema: z.object({ role: z.string() }),
    template: 'You are a {{role}}.',
  });

  const taskComponent = createPromptComponent({
    key: 'task',
    schema: z.object({ task: z.string() }),
    template: 'Task: {{task}}',
  });

  const composition1 = createPromptComposition({ id: 'comp-1', components: [roleComponent] });
  const composition2 = createPromptComposition({ id: 'comp-2', components: [taskComponent] });
  const composition3 = createPromptComposition({
    id: 'comp-3',
    components: [roleComponent, taskComponent],
  });

  describe('unknown options', () => {
    it('should reject a removed registry option', () => {
      const legacyConfig = { compositions: [composition1], defaultCost: { inputTokenPrice: 1 } };

      expect(() => new Promptype(legacyConfig)).toThrow(
        '[Promptype] Unknown option "defaultCost" in registry config.\n' +
          '> Valid options: compositions.',
      );
    });

    it('should reject a removed option on a composition entry', () => {
      const legacyEntry = { composition: composition1, cost: { inputTokenPrice: 1 } };

      expect(() => new Promptype({ compositions: [legacyEntry] })).toThrow(
        '[Promptype] Unknown option "cost" in registry entry "comp-1".\n' +
          '> Valid options: composition, fixtures, context.',
      );
    });
  });

  describe('entries', () => {
    it('should accept compositions directly, without fixtures', () => {
      const registry = new Promptype({ compositions: [composition1, composition2] });

      expect(registry.getCompositions()).toEqual([
        { composition: composition1, fixtures: undefined },
        { composition: composition2, fixtures: undefined },
      ]);
    });

    it('should keep the fixtures of entries given as objects, mixed with direct compositions', () => {
      const fixtures = { basic: { task: 'diagnose' }, icu: { task: 'stabilize' } };

      const registry = new Promptype({
        compositions: [composition1, { composition: composition2, fixtures }, composition3],
      });

      const entries = registry.getCompositions();
      expect(entries.map((entry) => entry.composition)).toEqual([
        composition1,
        composition2,
        composition3,
      ]);
      expect(entries.map((entry) => entry.fixtures)).toEqual([undefined, fixtures, undefined]);
    });

    it('should accept an empty registry', () => {
      const registry = new Promptype({ compositions: [] });

      expect(registry.getCompositions()).toEqual([]);
      expect(registry.getComposition('comp-1')).toBeUndefined();
    });

    it.each([
      null,
      undefined,
      {},
      { compostion: {} },
      { fixtures: {} },
      { composition: undefined },
    ])('should reject the entry %j', (entry) => {
      expect(() => new Promptype({ compositions: [entry as never] })).toThrow(
        /Registry entry 0 is not valid/,
      );
    });

    it.each(['id', 'schema', 'contextSchema', 'build'] as const)(
      'should reject a composition without %s',
      (member) => {
        const composition = Object.fromEntries(
          Object.entries(composition1).filter(([name]) => name !== member),
        );

        expect(() => new Promptype({ compositions: [composition as never] })).toThrow(
          /Registry entry 0 is not valid/,
        );
        expect(() => new Promptype({ compositions: [{ composition } as never] })).toThrow(
          /Registry entry 0 is not valid/,
        );
      },
    );

    it('should reject a composition of a version without contextSchema, and explain it', () => {
      const legacy = { ...composition1, contextSchema: undefined };

      expect(() => new Promptype({ compositions: [legacy as never] })).toThrow(
        '[Promptype] Registry entry 0 is not valid.\n' +
          '> Pass a composition or { composition, fixtures }, with a composition made by createPromptComposition() of this version of promptype.',
      );
    });

    it('should reject a composition whose build is not a function', () => {
      const broken = { ...composition1, build: 5 };

      expect(() => new Promptype({ compositions: [broken as never] })).toThrow(
        /Registry entry 0 is not valid/,
      );
    });

    it('should give the position of the entry that is not valid', () => {
      expect(() => new Promptype({ compositions: [composition1, null as never] })).toThrow(
        /Registry entry 1 is not valid/,
      );
    });

    it.each([5, null, [{ role: 'x' }]])('should reject the context %j', (context) => {
      expect(
        () => new Promptype({ compositions: [{ composition: composition1, context } as never] }),
      ).toThrow('Context of registry entry "comp-1" must be an object');
    });

    it.each([5, null, [{ role: 'x' }]])('should reject the fixtures %j', (fixtures) => {
      expect(
        () => new Promptype({ compositions: [{ composition: composition1, fixtures } as never] }),
      ).toThrow(/Fixtures of registry entry "comp-1" must be an object/);
    });

    it('should reject a config without compositions', () => {
      expect(() => new Promptype({} as never)).toThrow(/needs a "compositions" array/);
    });
  });

  describe('duplicate ids', () => {
    it.each([
      ['two entries', [{ composition: composition1 }, { composition: composition1 }]],
      ['two direct compositions', [composition1, composition1]],
      ['a direct composition and an entry', [composition1, { composition: composition1 }]],
    ])('should reject %s with the same id', (_name, compositions) => {
      expect(() => new Promptype({ compositions })).toThrow(
        '[Promptype] Registry contains duplicate composition IDs.\n> Duplicate IDs: comp-1\n',
      );
    });

    it('should list each duplicated id once', () => {
      expect(
        () =>
          new Promptype({
            compositions: [
              composition1,
              composition1,
              composition1,
              composition3,
              composition2,
              composition2,
            ],
          }),
      ).toThrow(
        '> Duplicate IDs: comp-1, comp-2\n' +
          '> All composition IDs must be unique within the registry.',
      );
    });
  });

  describe('getCompositions()', () => {
    it('should return the entries in the order they were given', () => {
      const registry = new Promptype({
        compositions: [composition3, composition1, composition2],
      });

      expect(registry.getCompositions().map((entry) => entry.composition.id)).toEqual([
        'comp-3',
        'comp-1',
        'comp-2',
      ]);
    });

    it('should not expose its internal list', () => {
      const registry = new Promptype({ compositions: [composition1] });

      registry.getCompositions().length = 0;

      expect(registry.getCompositions()).toHaveLength(1);
    });

    it('should not change when the given array changes afterwards', () => {
      const compositions: PromptComposition[] = [composition1];
      const registry = new Promptype({ compositions });

      compositions.push(composition2);

      expect(registry.getCompositions()).toHaveLength(1);
    });
  });

  describe('getComposition()', () => {
    const registry = new Promptype({
      compositions: [
        { composition: composition1, fixtures: { basic: { role: 'doctor' } } },
        composition2,
      ],
    });

    it('should return the entry with its fixtures by composition id', () => {
      expect(registry.getComposition('comp-1')).toEqual({
        composition: composition1,
        fixtures: { basic: { role: 'doctor' } },
      });
      expect(registry.getComposition('comp-2')?.composition).toBe(composition2);
    });

    it.each(['non-existent', 'comp', 'comp-', 'COMP-1', 'toString', 'constructor', ''])(
      'should return undefined for the id %j',
      (id) => {
        expect(registry.getComposition(id)).toBeUndefined();
      },
    );
  });

  it('should keep the example context of an entry', () => {
    const composition = createPromptComposition({
      id: 'with-context',
      components: [createPromptComponent({ key: 'notice', template: 'Be brief.' })],
    });
    const context = { language: 'Spanish' };

    expect(
      new Promptype({ compositions: [{ composition, context }] }).getComposition('with-context'),
    ).toEqual({ composition, context });
  });
});
