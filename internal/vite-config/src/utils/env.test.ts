import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getDefaultPwaOptions } from '../options';
import { loadAndConvertEnv } from './env';

let projectDir: string;
let previousCwd: string;
let previousShellEnv: Record<string, string>;

/**
 * Snapshot the shell VITE_* variables and clear them, so every case starts from
 * the same environment: a developer who exported VITE_DEV_HOST before running
 * the suite must not change what these cases observe. restoreShellEnv() puts
 * the variables back.
 */
function takeOverShellEnv() {
  previousShellEnv = {};
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('VITE_')) {
      const value = process.env[key];
      if (value !== undefined) {
        previousShellEnv[key] = value;
      }
      Reflect.deleteProperty(process.env, key);
    }
  }
}

function restoreShellEnv() {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('VITE_')) {
      Reflect.deleteProperty(process.env, key);
    }
  }
  for (const [key, value] of Object.entries(previousShellEnv)) {
    process.env[key] = value;
  }
}

async function useEnvFile(content: string) {
  await writeFile(join(projectDir, '.env'), content, 'utf8');
}

beforeEach(async () => {
  projectDir = await mkdtemp(join(tmpdir(), 'youxu-env-'));
  previousCwd = process.cwd();
  takeOverShellEnv();
  process.chdir(projectDir);
});

afterEach(async () => {
  restoreShellEnv();
  process.chdir(previousCwd);
  await rm(projectDir, { force: true, recursive: true });
});

describe('loadAndConvertEnv', () => {
  it('ignores the retired mock server flag in existing local overrides', async () => {
    await useEnvFile('VITE_NITRO_MOCK=true\nVITE_PORT=5666\n');
    const config = await loadAndConvertEnv('VITE_', ['.env']);
    expect(config.port).toBe(5666);
    expect(config).not.toHaveProperty('nitroMock');
  });

  it('uses the Youxu title by default and respects a custom app title', async () => {
    await useEnvFile('VITE_PORT=5666\n');
    const defaults = await loadAndConvertEnv('VITE_', ['.env']);
    expect(defaults.appTitle).toBe('有序管理系统');

    await useEnvFile('VITE_APP_TITLE=示例控制台\n');
    const { appTitle } = await loadAndConvertEnv('VITE_', ['.env']);
    expect(appTitle).toBe('示例控制台');
    expect(getDefaultPwaOptions(appTitle).manifest).toMatchObject({
      description: '示例控制台',
    });
  });

  it('binds the dev server to the loopback interface by default', async () => {
    await useEnvFile('VITE_PORT=5666\n');

    const { devHost, port } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('127.0.0.1');
    expect(port).toBe(5666);
  });

  it('lets VITE_DEV_HOST expose the dev server on purpose', async () => {
    await useEnvFile('VITE_DEV_HOST=0.0.0.0\n');

    const { devHost } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('0.0.0.0');
  });

  it('treats an empty VITE_DEV_HOST as unset and keeps the loopback default', async () => {
    // `VITE_DEV_HOST=` parses to an empty string, and Vite turns `host: ''`
    // into 0.0.0.0, so an empty value must fall back to the loopback address.
    await useEnvFile('VITE_DEV_HOST=\n');

    const { devHost } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('127.0.0.1');
  });

  it('treats a whitespace-only VITE_DEV_HOST exported in the shell as unset', async () => {
    // dotenv already trims a value read from a file, but the shell hands over
    // whatever it was given, so `VITE_DEV_HOST='   '` reaches the config as
    // blanks and must not become the host name.
    await useEnvFile('VITE_PORT=5666\n');
    process.env.VITE_DEV_HOST = '   ';

    const { devHost } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('127.0.0.1');
  });

  it('keeps the .env host when the shell exports blanks for the same key', async () => {
    // A blank shell value is not an override: dropping it must not shadow the
    // host the .env file configures.
    await useEnvFile('VITE_DEV_HOST=0.0.0.0\n');
    process.env.VITE_DEV_HOST = '   ';

    const { devHost } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('0.0.0.0');
  });

  it('reads VITE_DEV_HOST exported in the shell when no .env file sets it', async () => {
    await useEnvFile('VITE_PORT=5666\n');
    process.env.VITE_DEV_HOST = '0.0.0.0';

    const { devHost, port } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('0.0.0.0');
    expect(port).toBe(5666);
  });

  it('lets the shell value win over the same key in .env', async () => {
    // The shell has to win: Vite's own loadEnv() gives process.env priority,
    // and a developer who exports VITE_DEV_HOST for one run should not have to
    // edit a tracked .env file to reach the dev server from another machine.
    await useEnvFile('VITE_DEV_HOST=127.0.0.1\n');
    process.env.VITE_DEV_HOST = '0.0.0.0';

    const { devHost } = await loadAndConvertEnv('VITE_', ['.env']);

    expect(devHost).toBe('0.0.0.0');
  });
});
