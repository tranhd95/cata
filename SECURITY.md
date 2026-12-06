# Security policy

## Supported versions

We fix security problems only in the latest version. [usecata.app](https://usecata.app) always runs
the latest version. If you host Cata yourself, update to the latest version. The
[changelog](CHANGELOG.md) lists the versions.

## Report a vulnerability

Do not open a public issue for a security problem.

1. Go to the [Security tab](https://github.com/tranhd95/cata/security) of the repository.
2. Click **Report a vulnerability**.
3. Describe the problem, the steps to reproduce it, and its effect.

GitHub keeps the report private between you and the maintainer. One person maintains Cata in their
free time. Expect a first answer in two weeks or less.

## Scope

These parts are in scope:

- The pairing server: [`web/server/signal.ts`](web/server/signal.ts) and
  [`web/server/serve.ts`](web/server/serve.ts).
- The remote: the pairing link, the six-digit code and the connection between the remote and the
  main device.
- The parsers for preset files (`.catl6p`) and set files (`.catl6a`).
- Any way for a page, a file or a remote to write to the amp without an action from the user.

These parts are out of scope:

- The amp and its firmware. Report problems with them to Line 6.
- Catalyst Edit and other programs from Line 6.
- A site that hosts a changed copy of Cata.
