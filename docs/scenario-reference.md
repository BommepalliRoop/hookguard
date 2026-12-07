# Scenario reference

The [provider fixture guide](provider-fixtures.md) explains how to adapt a synthetic scenario to a provider's event envelope.

Run `hookguard validate --config examples/scenarios/duplicate.yaml` after building the workspace. Validation reads YAML and fixture files locally. The [duplicate example](../examples/scenarios/duplicate.yaml) uses a [synthetic payment](../examples/scenarios/fixtures/payment-captured.json) and expects one credit after three deliveries.

## Version 1

| Field | Meaning |
| --- | --- |
| `version` | Schema version. Use `1`. |
| `name` | Label for the scenario and its report. |
| `scenario` | `duplicate`, `out_of_order`, `retry`, `signed_payload`, `bad_signature`, `stale_signature`, or `invalid_payload`. |
| `fixture.path` | Regular file relative to the scenario directory. The size limit is 1 MiB. |
| `fixture.eventIdPath` | Simple JSONPath for an event identifier, such as `$.id`. |
| `seed` | Optional unsigned 32-bit integer for deterministic scheduling. |
| `execution` | Delivery count, timeout, optional retry policy, and simulated failure. |
| `assertions` | One or more HTTP status, delivery count, or read-only JSON state expectations. |
| `security` | Explicit allowed origins and a list of redaction paths. |

Use `http_status` with one expected status or a list. Use `delivery_count` with the expected number of attempts. Use `state_json` with a read-only endpoint, simple JSONPath, and the expected JSON value. A status check verifies the HTTP response. The state probe verifies the observable business effect.

The CLI exit codes are 0 for success, 1 for a failed scenario assertion, 2 for configuration or usage errors, 3 for target policy rejection, and 4 for unexpected runtime failures.

## Delivery and retries

`run` sends events to an explicit loopback origin listed in `security.allowTargets`. A state probe uses GET and must also use an allowed origin. Redirect responses stop execution.

Duplicate scenarios send the original bytes to the same target for each delivery. An out-of-order fixture is a JSON array of events. Its seed produces a repeatable order. A retry policy sets `maxAttempts`, fixed `backoffMs`, optional seeded `jitterMs`, and retryable HTTP `statuses`. For retryable 429 and 503 responses, a longer valid `Retry-After` can increase the delay up to 60 seconds.

`http_status` evaluates the last attempt of each delivery. `delivery_count` counts all attempts, including retries. `state_json` reads the observed state after delivery.

## Signature scenarios

Use `signed_payload` for a fresh HMAC, `bad_signature` for a mismatched digest, and `stale_signature` for an expired timestamp. Set `HOOKGUARD_SIGNING_SECRET` to the same synthetic value in the runner and the receiver. See the [security model](security-model.md) for the signed-byte format, timestamp window, and worked example.

## Reports

The default `run` output is a text summary. Use `--format json` to save a version 1 run result, `--format junit` to emit one JUnit test case per assertion, or `--format html` to write a static HTML report. Redirect standard output to a file for local viewing or CI. Reports are emitted for passing and failing assertions. Configuration and target errors use standard error and the corresponding exit codes.

Use `hookguard report` to convert a saved version 1 JSON result from `run --format json` offline. The command reads a local file of at most 4 MiB and writes the converted report to standard output. Choose `--format junit` (the default) or `--format html` for a static report you can open locally.

```sh
hookguard report --input run.json > report.xml
hookguard report --input run.json --format html > report.html
```

`report` exits with 0 when all assertions passed, 1 when an assertion failed, and 2 on an input or usage error. Both assertion outcomes produce a report. Input errors are written to standard error.

A `security.redactPaths` entry uses the same simple JSONPath syntax as a state assertion, relative to the root of the state response. An overlapping path hides expected and observed numbers in assertion details while the assertion still compares the original values. Use `$` to hide all state values. Reports omit raw fixture and response bodies, URLs, and headers. Use a non-sensitive scenario name because reports include it as a label.
