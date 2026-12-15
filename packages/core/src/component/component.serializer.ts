/**
 * Gives `Map` and `Set` a JSON form; `JSON.stringify` writes both as `{}`.
 * @internal
 */
function _replaceCollections(_key: string, value: unknown): unknown {
  if (value instanceof Map) {
    return Object.fromEntries(value);
  }
  if (value instanceof Set) {
    return [...value];
  }
  return value;
}

/**
 * Serializes a value as JSON, with a `Map` as an object and a `Set` as an array.
 *
 * @returns The JSON text, or `undefined` when the value has no JSON form
 * @throws {TypeError} When the value has a circular reference or a `bigint`
 * @internal
 */
export function serializeToJson(value: unknown): string | undefined {
  return JSON.stringify(value, _replaceCollections);
}
