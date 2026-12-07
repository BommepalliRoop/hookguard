# HookGuard

**Local-first, open-source reliability testing for webhook consumers.**

HookGuard is a public, MIT-licensed TypeScript CLI for testing webhook consumers locally. It sends synthetic events to explicit loopback targets and checks HTTP responses, delivery attempts, and the consumer's observable state.

In the Express demo, three deliveries of the same payment event each receive HTTP 200. The state assertion fails when the buggy consumer records three credits and passes when the idempotent consumer records one.

## What you can test

- Duplicate, retried, and out-of-order deliveries with repeatable scheduling
- Consumer handling of valid, invalid, and stale HMAC signatures
- HTTP status, delivery count, and business-state assertions
- Text, JSON, JUnit, and static HTML reports for local inspection and CI

## Roadmap

1. Repository setup, test fixtures, safe endpoint validation, first CLI command
2. Scenario runner and assertions
3. Signatures, idempotency and retry simulation
4. Reports, example consumer and CI
5. Documentation, security hardening and tagged releases
6. Optional web UI only after a useful CLI is stable

See [current implementation status](docs/IMPLEMENTATION_PROGRESS.md). Read [the project BRD](docs/plan/02_PROJECT_BRD.md), [architecture](docs/plan/03_ARCHITECTURE_HLD_LLD.md), [engineering backlog](docs/plan/04_PROJECT_DELIVERY_BACKLOG.md), and [Codex model routing](docs/plan/12_MODEL_ROUTING_AND_TASK_MATRIX.md).

## Getting started

Follow the [quickstart](docs/quickstart.md) to build from a clean checkout on
macOS, Linux, or Windows, generate a synthetic scenario, and see the same test
fail against the buggy Express consumer and pass against the fixed one.

See the [scenario reference](docs/scenario-reference.md) for supported fields
and [Contributing](CONTRIBUTING.md) for development checks.

## Open-source participation

Please read [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md) before contributing. All contributions must be original or appropriately licensed, include tests where applicable, and respect maintainer feedback.

## License

[MIT License](LICENSE) for the repository's original contents. Contributed code must respect the contributor's authority to license it; do not copy employer or third-party proprietary material.
