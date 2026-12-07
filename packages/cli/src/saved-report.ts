import { Buffer } from 'node:buffer';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { TextDecoder } from 'node:util';
import { runResultSchema, type RunResultV1 } from '@hookguard/schema';

const maxReportBytes = 4 * 1024 * 1024;

export class ReportInputError extends Error {}

async function readReportBytes(input: string): Promise<Buffer> {
  if (/^[\\/]{2}/u.test(input)) {
    throw new ReportInputError('Choose a local JSON report file.');
  }
  const file = await open(
    input,
    constants.O_RDONLY | (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxReportBytes) {
      throw new ReportInputError(
        'Expected a regular JSON file of at most 4 MiB.',
      );
    }

    // Read one extra byte to detect a file growing after the size check.
    const bytes = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(
        bytes,
        offset,
        bytes.length - offset,
        offset,
      );
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset !== stat.size) {
      throw new ReportInputError('The JSON report changed while being read.');
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
}

export async function loadSavedReport(input: string): Promise<RunResultV1> {
  try {
    const bytes = await readReportBytes(input);
    const raw: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    );
    // Check the runner's bounds before collecting validation issues per entry.
    if (
      raw !== null &&
      typeof raw === 'object' &&
      (('attempts' in raw &&
        Array.isArray(raw.attempts) &&
        raw.attempts.length > 100 * 10) ||
        ('assertions' in raw &&
          Array.isArray(raw.assertions) &&
          raw.assertions.length > 32))
    ) {
      throw new ReportInputError(
        'Report exceeds the scenario execution limits.',
      );
    }
    const result = runResultSchema.parse(raw);
    if (result.passed !== result.assertions.every(({ passed }) => passed)) {
      throw new ReportInputError('Run outcome disagrees with its assertions.');
    }
    return result;
  } catch (error) {
    if (error instanceof ReportInputError) throw error;
    throw new ReportInputError(
      'Expected a readable, valid HookGuard v1 JSON report.',
    );
  }
}
