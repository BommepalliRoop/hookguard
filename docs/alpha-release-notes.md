# HookGuard 0.1.0-alpha.1 candidate

This candidate tests synthetic webhook consumers on explicitly allowed loopback origins. It includes offline YAML and JSON validation, duplicate and out-of-order delivery, bounded retries, and assertions against observed consumer state. The CLI supports text, JSON, JUnit, and static HTML output.

The Express, Fastify, and Hono examples expose a deliberately buggy mode and a fixed mode. In the compiled Express CI demo, the buggy receiver applied three credits and HookGuard exited 1. The fixed receiver applied one credit and HookGuard exited 0. CI verified both reports on Linux Node.js 22, 24, and 26 and Windows Node.js 24. [Engineering run](https://github.com/BommepalliRoop/hookguard/actions/runs/45996073565)

Build the private candidate and verify a clean installation using the [release instructions](release.md). The [security model](security-model.md) describes the limits on network access, fixture paths, signatures, and reports.
