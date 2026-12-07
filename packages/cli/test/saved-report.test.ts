import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/program.js';

const samples = fileURLToPath(
  new URL('../../../examples/sample-reports/', import.meta.url),
);
const maxInputBytes = 4 * 1024 * 1024;
const privateMarker = 'synthetic-private-report-data';

async function report(args: readonly string[]) {
  const writeOut = vi.fn<(message: string) => void>();
  const writeErr = vi.fn<(message: string) => void>();
  const exitCode = await runCli(['report', ...args], { writeOut, writeErr });
  return {
    exitCode,
    stdout: writeOut.mock.calls.flat().join(''),
    stderr: writeErr.mock.calls.flat().join(''),
  };
}

describe('hookguard report', () => {
  it.each([
    { sample: 'fixed', formatArgs: [], exitCode: 0 },
    { sample: 'buggy', formatArgs: ['--format', 'junit'], exitCode: 1 },
  ])(
    'writes the saved $sample result as JUnit',
    async ({ sample, formatArgs, exitCode }) => {
      const xml = await readFile(join(samples, `${sample}.xml`), 'utf8');

      expect(
        await report([
          '--input',
          join(samples, `${sample}.json`),
          ...formatArgs,
        ]),
      ).toEqual({
        exitCode,
        stdout: xml.replaceAll('\r\n', '\n'),
        stderr: '',
      });
    },
  );

  it.each([
    {
      sample: 'fixed',
      outcome: 'Passed',
      evidence: 'Expected 1, observed 1.',
      exitCode: 0,
    },
    {
      sample: 'buggy',
      outcome: 'Failed',
      evidence: 'Expected 1, observed 3.',
      exitCode: 1,
    },
  ])(
    'writes the saved $sample result as HTML',
    async ({ sample, outcome, evidence, exitCode }) => {
      const result = await report([
        '--input',
        join(samples, `${sample}.json`),
        '--format',
        'html',
      ]);

      expect(result.exitCode).toBe(exitCode);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('<h1>payment-captured-duplicate</h1>');
      expect(result.stdout).toContain(`<strong>${outcome}</strong>`);
      expect(result.stdout).toContain(evidence);
    },
  );

  it.each([
    { options: [], diagnostic: '--input' },
    { options: ['--input'], diagnostic: '--input' },
    {
      options: ['--input', join(samples, 'fixed.json'), '--format'],
      diagnostic: '--format',
    },
    {
      options: ['--input', join(samples, 'fixed.json'), '--format', 'json'],
      diagnostic: '--format',
    },
    {
      options: [
        '--input',
        join(samples, 'fixed.json'),
        '--target',
        'http://127.0.0.1:1',
      ],
      diagnostic: '--target',
    },
  ])('rejects invalid options $options', async ({ options, diagnostic }) => {
    const result = await report(options);

    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(diagnostic);
  });

  describe('input validation', () => {
    let directory: string;
    let input: string;
    let passingJson: string;

    beforeEach(async () => {
      passingJson = await readFile(join(samples, 'fixed.json'), 'utf8');
      directory = await mkdtemp(join(tmpdir(), 'hookguard-saved-report-'));
      input = join(directory, `${privateMarker}.json`);
    });

    afterEach(async () => {
      await rm(directory, { recursive: true });
    });

    it.each([
      { name: 'malformed JSON', content: () => `{"${privateMarker}":` },
      {
        name: 'unsupported version',
        content: (json: string) =>
          json.replace('"schemaVersion": 1', '"schemaVersion": 2'),
      },
      {
        name: 'unexpected fields',
        content: (json: string) =>
          json.replace(
            '"schemaVersion": 1',
            `"schemaVersion": 1, "unexpected": "${privateMarker}"`,
          ),
      },
      { name: 'a missing file' },
      {
        name: 'inconsistent run outcome',
        content: (json: string) =>
          JSON.stringify({ ...JSON.parse(json), passed: false }),
      },
      {
        name: 'too many attempts',
        content: (json: string) =>
          JSON.stringify({
            ...JSON.parse(json),
            attempts: Array.from({ length: 1001 }, () => ({
              sequence: 1,
              durationMs: 0,
            })),
          }),
      },
      {
        name: 'too many assertions',
        content: (json: string) =>
          JSON.stringify({
            ...JSON.parse(json),
            assertions: Array.from({ length: 33 }, () => ({
              kind: 'http_status',
              passed: true,
              detail: 'OK',
            })),
          }),
      },
    ])('rejects $name with a generic diagnostic', async ({ content }) => {
      if (content) await writeFile(input, content(passingJson));

      const result = await report(['--input', input]);

      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe('');
      expect(result.stderr).toMatch(/^Configuration error: [^\r\n]+\n$/u);
      expect(result.stderr).not.toContain(privateMarker);
      expect(result.stderr).not.toContain(directory);
    });

    it('accepts a 4 MiB result and rejects it with one extra byte', async () => {
      const padding = ' '.repeat(
        maxInputBytes - Buffer.byteLength(passingJson),
      );
      await writeFile(input, passingJson + padding);

      const accepted = await report(['--input', input]);
      expect(accepted.exitCode).toBe(0);
      expect(accepted.stdout).toContain('tests="3" failures="0"');
      expect(accepted.stderr).toBe('');

      await writeFile(input, passingJson + padding + ' ');

      const rejected = await report(['--input', input]);
      expect(rejected.exitCode).toBe(2);
      expect(rejected.stdout).toBe('');
      expect(rejected.stderr).toMatch(/^Configuration error: [^\r\n]+\n$/u);
      expect(rejected.stderr).not.toContain(privateMarker);
      expect(rejected.stderr).not.toContain(directory);
    });
  });
});
