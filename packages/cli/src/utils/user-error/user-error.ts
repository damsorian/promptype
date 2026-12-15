/**
 * An error the user can fix from its message alone (a wrong option or config value),
 * so the logger leaves out the stack.
 */
export class UserError extends Error {
  override readonly name = 'UserError';
}
