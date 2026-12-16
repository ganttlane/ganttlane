/** The types of `spawn-command.mjs`, for the scripts written in TypeScript. */
import type {
  ChildProcess,
  SpawnOptions,
  SpawnSyncOptions,
  SpawnSyncReturns,
} from 'node:child_process';

export function spawnCommand(command: string, args: string[], options?: SpawnOptions): ChildProcess;

export function spawnCommandSync(
  command: string,
  args: string[],
  options?: SpawnSyncOptions,
): SpawnSyncReturns<string | Buffer>;
