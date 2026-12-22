# Security Policy

## Supported Versions

Security fixes are released for the latest major version of `promptype` and `promptype-cli`.

## Report a Vulnerability

Don't open a public issue. Report it privately on GitHub: open the [Security tab](https://github.com/mindtone-ai/promptype/security) and choose **Report a vulnerability**. Include the version, the impact and the steps to reproduce it.

## Scope

- Promptype inserts values into prompts without escaping them. Prompt injection through a value that your application passes as input is not a vulnerability of Promptype; see [Untrusted Input](docs/learn/02_compositions.md#-untrusted-input).
- `promptype build` runs your `promptype.config.ts`. Running it in an untrusted repository is out of scope.
