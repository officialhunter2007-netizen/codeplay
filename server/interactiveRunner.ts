import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream } from "node:fs";
import {
  mkdir,
  mkdtemp,
  open,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
  chmod,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import type { ProgrammingLanguage } from "../src/types/scene";

export type InteractiveEventType =
  | "output"
  | "awaiting_input"
  | "input_accepted"
  | "exit"
  | "files"
  | "error"
  | "deleted";

export interface InteractiveEvent {
  id: number;
  sessionId: string;
  type: InteractiveEventType;
  timestamp: number;
  stream?: "stdout" | "stderr";
  data?: string;
  value?: string;
  code?: number | null;
  exitCode?: number | null;
  signal?: NodeJS.Signals | null;
  timedOut?: boolean;
  phase?: "compile" | "runtime" | "validation";
  message?: string;
  files?: Record<string, string>;
  status?: InteractiveSessionStatus;
}

export type InteractiveSessionStatus =
  | "compiling"
  | "running"
  | "awaiting_input"
  | "exited"
  | "error"
  | "killed";

export interface SandboxFile {
  path: string;
  content: string;
}

export type InitialFiles = Record<string, string> | SandboxFile[];

export interface InteractiveStartOptions {
  code: string;
  language?: ProgrammingLanguage;
  /** Optional initial stdin written to the child process without closing it. */
  stdin?: string;
  initialFiles?: InitialFiles;
  randomValues?: number[];
  timeValue?: number;
  timeoutMs?: number;
  maxFiles?: number;
  workspaceKey?: string;
  owner?: string;
  signal?: AbortSignal;
}

export interface SandboxRun {
  input?: string;
  value?: string;
  args?: string[];
  expectedFiles?: string[] | Record<string, string>;
  timeoutMs?: number;
}

export interface SandboxExecuteOptions extends InteractiveStartOptions {
  runs?: Array<string | SandboxRun>;
  expectedFiles?: string[] | Record<string, string>;
}

export interface InteractiveSessionSnapshot {
  id: string;
  sessionId: string;
  status: InteractiveSessionStatus;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  nextEventId: number;
  compileOutput: string;
  startedAt: number;
}

export interface SandboxRunResult {
  index: number;
  run: number;
  stdout: string;
  stderr: string;
  output: string;
  exitCode: number | null;
  code: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  files: Record<string, string>;
  expectedFiles?: Record<string, { expected: string; actual: string | null; passed: boolean }>;
  error?: string;
}

export interface SandboxExecuteResult {
  success: boolean;
  status: "completed" | "compile_error" | "runtime_error" | "timeout";
  compileStdout: string;
  compileStderr: string;
  compileError?: string;
  runs: SandboxRunResult[];
  results: SandboxRunResult[];
  files: Record<string, string>;
}

interface InternalSession {
  id: string;
  language: ProgrammingLanguage;
  directory: string;
  executable: string;
  events: InteractiveEvent[];
  listeners: Set<() => void>;
  status: InteractiveSessionStatus;
  child: ChildProcess | null;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  timeoutMs: number;
  maxFiles: number;
  timer: NodeJS.Timeout | null;
  inputPromptTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  outputBytes: number;
  startedAt: number;
  deleted: boolean;
  expectsInput: boolean;
  stdin: string;
  compileOutput: string;
  abortSignal?: AbortSignal;
  sharedWorkspace: boolean;
  owner?: string;
}

interface CompileResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  error?: string;
}

export interface InteractiveRunnerLimits {
  compileTimeoutMs?: number;
  runTimeoutMs?: number;
  maxTimeoutMs?: number;
  /** مهلة انتظار الطالب ليكتب، منفصلة عن مهلة التنفيذ. */
  inputWaitMs?: number;
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalFileBytes?: number;
  maxOutputBytes?: number;
  sessionTtlMs?: number;
}

const DEFAULTS = {
  compileTimeoutMs: 20_000,
  runTimeoutMs: 5_000,
  maxTimeoutMs: 30_000,
  inputWaitMs: 5 * 60 * 1000,
  maxFiles: 5,
  maxFileBytes: 512 * 1024,
  maxTotalFileBytes: 64 * 1024,
  maxOutputBytes: 64 * 1024,
  sessionTtlMs: 5 * 60 * 1000,
};

const INTERNAL_NAMES = new Set([
  "main.cpp",
  "main.py",
  "program",
  ".codeplay-runtime.cpp",
  ".codeplay-compile.stdout",
  ".codeplay-compile.stderr",
]);

function boundedInteger(value: number | undefined, fallback: number, maximum: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(maximum, Math.floor(value as number)));
}

function normalizeFiles(files?: InitialFiles): SandboxFile[] {
  if (!files) return [];
  if (Array.isArray(files)) return files;
  return Object.entries(files).map(([filePath, content]) => ({ path: filePath, content }));
}

function safeRelativePath(filePath: string): string {
  if (typeof filePath !== "string" || filePath.length === 0 || filePath.includes("\0")) {
    throw new Error("Invalid file path");
  }
  const normalized = path.posix.normalize(filePath.replace(/\\/g, "/"));
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../") ||
    path.posix.isAbsolute(normalized) ||
    /^[a-zA-Z]:\//.test(normalized)
  ) {
    throw new Error(`Unsafe file path: ${filePath}`);
  }
  if (INTERNAL_NAMES.has(normalized) || normalized.startsWith(".codeplay-")) {
    throw new Error(`Reserved file path: ${filePath}`);
  }
  return normalized;
}

function minimalEnvironment(timeValue?: number, language: ProgrammingLanguage = 'cpp'): NodeJS.ProcessEnv {
  return {
    PATH: "/usr/local/bin:/usr/bin:/bin",
    HOME: "/tmp",
    TMPDIR: "/tmp",
    LANG: language === 'python' ? "C.UTF-8" : "C",
    LC_ALL: language === 'python' ? "C.UTF-8" : "C",
    ...(language === 'python' ? { PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' } : {}),
    SOURCE_DATE_EPOCH: String(Math.trunc(timeValue ?? 1_700_000_000)),
  };
}

function runtimeSource(randomValues: number[] = [], timeValue = 1_700_000_000): string {
  const values = randomValues.map((value) => {
    if (!Number.isFinite(value)) throw new Error("randomValues must contain finite numbers");
    return Math.max(0, Math.min(2_147_483_647, Math.trunc(value)));
  });
  const seconds = Number.isFinite(timeValue) ? Math.trunc(timeValue) : 1_700_000_000;
  return `#include <cstddef>
#include <cstdlib>
#include <ctime>
namespace {
std::size_t codeplay_random_index = 0;
const int codeplay_random_values[] = {${values.length ? values.join(",") : "0"}};
const std::size_t codeplay_random_count = ${Math.max(1, values.length)};
}
extern "C" int rand(void) noexcept {
  return codeplay_random_values[codeplay_random_index++ % codeplay_random_count];
}
extern "C" void srand(unsigned int) noexcept { codeplay_random_index = 0; }
extern "C" std::time_t time(std::time_t* result) noexcept {
  const std::time_t fixed_time = static_cast<std::time_t>(${seconds});
  if (result) *result = fixed_time;
  return fixed_time;
}
`;
}

/** A real, bwrap-isolated C++ compiler/process runner. */
function inferSignalFromExitCode(exitCode: number | null): NodeJS.Signals | null {
  const signals: Record<number, NodeJS.Signals> = {
    129: 'SIGHUP', 130: 'SIGINT', 131: 'SIGQUIT', 132: 'SIGILL', 133: 'SIGTRAP',
    134: 'SIGABRT', 135: 'SIGBUS', 136: 'SIGFPE', 137: 'SIGKILL', 138: 'SIGUSR1',
    139: 'SIGSEGV', 140: 'SIGUSR2', 141: 'SIGPIPE', 142: 'SIGALRM', 143: 'SIGTERM', 152: 'SIGXCPU',
  };
  return exitCode === null ? null : signals[exitCode] ?? null;
}

export class InteractiveRunner {
  private readonly sessions = new Map<string, InternalSession>();
  private readonly workspaces = new Map<string, { directory: string; lastUsedAt: number }>();
  private readonly limits: Required<InteractiveRunnerLimits>;
  private readonly bwrapExecutable: string;
  private readonly cxxExecutable: string;
  private readonly pythonExecutable: string;
  private readonly emitter = new EventEmitter();

  constructor(options: InteractiveRunnerLimits & { bwrapExecutable?: string; cxxExecutable?: string; pythonExecutable?: string } = {}) {
    this.limits = {
      compileTimeoutMs: options.compileTimeoutMs ?? DEFAULTS.compileTimeoutMs,
      runTimeoutMs: options.runTimeoutMs ?? DEFAULTS.runTimeoutMs,
      maxTimeoutMs: options.maxTimeoutMs ?? DEFAULTS.maxTimeoutMs,
      maxFiles: options.maxFiles ?? DEFAULTS.maxFiles,
      maxFileBytes: options.maxFileBytes ?? DEFAULTS.maxFileBytes,
      maxTotalFileBytes: options.maxTotalFileBytes ?? DEFAULTS.maxTotalFileBytes,
      maxOutputBytes: options.maxOutputBytes ?? DEFAULTS.maxOutputBytes,
      sessionTtlMs: options.sessionTtlMs ?? DEFAULTS.sessionTtlMs,
      inputWaitMs: options.inputWaitMs ?? DEFAULTS.inputWaitMs,
    };
    this.bwrapExecutable = options.bwrapExecutable ?? process.env.BWRAP_PATH ?? "bwrap";
    this.cxxExecutable = options.cxxExecutable ?? process.env.CXX ?? "g++";
    this.pythonExecutable = options.pythonExecutable ?? process.env.PYTHON ?? "python3";
    this.emitter.setMaxListeners(0);
  }

  async start(options: InteractiveStartOptions): Promise<InteractiveSessionSnapshot> {
    if (!options || typeof options.code !== "string" || options.code.length === 0) {
      throw new Error("code is required");
    }
    const id = randomUUID();
    const language = options.language ?? 'cpp';
    const workspaceKey = options.workspaceKey?.trim();
    const existingWorkspace = workspaceKey ? this.workspaces.get(workspaceKey) : undefined;
    const directory = existingWorkspace?.directory ?? await mkdtemp(path.join(tmpdir(), "codeplay-interactive-"));
    if (existingWorkspace) existingWorkspace.lastUsedAt = Date.now();
    else if (workspaceKey) this.workspaces.set(workspaceKey, { directory, lastUsedAt: Date.now() });
    const timeoutMs = boundedInteger(options.timeoutMs, this.limits.runTimeoutMs, this.limits.maxTimeoutMs);
    const session: InternalSession = {
      id,
      language,
      directory,
      executable: path.join(directory, "program"),
      events: [],
      listeners: new Set(),
      status: "compiling",
      child: null,
      exitCode: null,
      signal: null,
      timedOut: false,
      timeoutMs,
      maxFiles: boundedInteger(options.maxFiles, this.limits.maxFiles, this.limits.maxFiles),
      timer: null,
      inputPromptTimer: null,
      cleanupTimer: null,
      outputBytes: 0,
      startedAt: Date.now(),
      deleted: false,
      expectsInput: language === 'python'
        ? /\binput\s*\(/.test(options.code)
        : /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/.test(options.code),
      stdin: options.stdin ?? '',
      compileOutput: '',
      abortSignal: options.signal,
      sharedWorkspace: Boolean(workspaceKey),
      owner: options.owner,
    };
    this.sessions.set(id, session);

    try {
      const withRuntimeShim = options.randomValues !== undefined || options.timeValue !== undefined;
      await this.prepareDirectory(directory, options.code, existingWorkspace ? {} : options.initialFiles, options.randomValues, options.timeValue, session.maxFiles, withRuntimeShim, language);
      let compilation = await this.compile(directory, options.timeValue, withRuntimeShim, options.signal, language);
      if (compilation.exitCode !== 0 && /ENOENT|no such file/i.test(compilation.stderr)) {
        await mkdir(directory, { recursive: true });
        await writeFile(path.join(directory, language === 'python' ? "main.py" : "main.cpp"), options.code, { mode: 0o600 });
        compilation = await this.compile(directory, options.timeValue, withRuntimeShim, options.signal, language);
      }
      session.compileOutput = [compilation.stdout, compilation.stderr].filter((part) => part.trim()).join('\n');
      if (compilation.exitCode !== 0 || compilation.timedOut) {
        session.status = "error";
        session.exitCode = compilation.exitCode;
        session.timedOut = compilation.timedOut;
        this.emit(session, {
          type: "error",
          phase: "compile",
          message: compilation.timedOut ? "Compilation timed out" : "Compilation failed",
          data: compilation.stderr || compilation.stdout,
          code: compilation.exitCode,
          exitCode: compilation.exitCode,
          timedOut: compilation.timedOut,
        });
        this.emit(session, {
          type: "exit",
          code: compilation.exitCode,
          exitCode: compilation.exitCode,
          timedOut: compilation.timedOut,
          status: session.status,
        });
        this.scheduleCleanup(session);
        return this.snapshot(session);
      }
      this.launch(session);
    } catch (error) {
      session.status = "error";
      this.emit(session, {
        type: "error",
        phase: "compile",
        message: error instanceof Error ? error.message : String(error),
      });
      this.emit(session, { type: "exit", status: session.status, exitCode: null, code: null });
      this.scheduleCleanup(session);
    }
    return this.snapshot(session);
  }

  startSession(options: InteractiveStartOptions): Promise<InteractiveSessionSnapshot> {
    return this.start(options);
  }

  get(id: string): InteractiveSessionSnapshot | null {
    const session = this.sessions.get(id);
    return session && !session.deleted ? this.snapshot(session) : null;
  }

  getSession(id: string): InteractiveSessionSnapshot | null {
    return this.get(id);
  }

  ownerOf(id: string): string | null {
    return this.sessions.get(id)?.owner ?? null;
  }

  async events(id: string, after = 0, waitMs = 0): Promise<{ events: InteractiveEvent[]; nextCursor: number; nextEventId: number; session: InteractiveSessionSnapshot } | null> {
    const session = this.sessions.get(id);
    if (!session || session.deleted) return null;
    const cursor = Math.max(0, Number.isFinite(after) ? Math.floor(after) : 0);
    const maximumWait = Math.max(0, Math.min(25_000, Number.isFinite(waitMs) ? waitMs : 0));
    const deadline = Date.now() + maximumWait;
    while (Date.now() < deadline) {
      const selected = session.events.filter((event) => event.id > cursor);
      if (selected.length > 0 || this.isTerminal(session)) break;
      await new Promise<void>((resolve) => {
        const listener = () => {
          session.listeners.delete(listener);
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(() => {
          session.listeners.delete(listener);
          resolve();
        }, Math.max(1, Math.min(500, deadline - Date.now())));
        session.listeners.add(listener);
      });
    }
    const selected = session.events.filter((event) => event.id > cursor);
    const nextCursor = selected.length ? selected[selected.length - 1].id : cursor;
    return { events: selected, nextCursor, nextEventId: nextCursor, session: this.snapshot(session) };
  }

  getEvents(id: string, after = 0, waitMs = 0) {
    return this.events(id, after, waitMs);
  }

  onEvent(id: string, listener: (event: InteractiveEvent) => void): (() => void) | null {
    if (!this.sessions.has(id)) return null;
    const channel = `event:${id}`;
    this.emitter.on(channel, listener);
    return () => this.emitter.off(channel, listener);
  }

  async input(id: string, value: string): Promise<InteractiveSessionSnapshot> {
    const session = this.sessions.get(id);
    if (!session) throw new Error("Session not found");
    if (typeof value !== "string") throw new Error("input value must be a string");
    if (value.length > this.limits.maxOutputBytes) throw new Error("Input is too large");
    if (!session.expectsInput || !session.child || this.isTerminal(session)) {
      throw new Error("Session is not accepting input");
    }
    const stdin = session.child.stdin;
    if (!stdin || !stdin.writable) throw new Error("Session is not accepting input");
    const accepted = stdin.write(value.endsWith('\n') ? value : `${value}\n`);
    if (!accepted) await new Promise<void>((resolve) => stdin.once("drain", resolve));
    session.status = "running";
    this.armTimer(session, session.timeoutMs);
    this.emit(session, { type: "input_accepted", value, data: value, status: session.status });
    // قراءة تالية بلا سؤال (أو Enter على سطر فارغ): لا ناتج يدل عليها، فنعود لانتظار الإدخال.
    this.awaitSilentInput(session, 300, () => true);
    return this.snapshot(session);
  }

  sendInput(id: string, value: string): Promise<InteractiveSessionSnapshot> {
    return this.input(id, value);
  }

  async delete(id: string): Promise<boolean> {
    const session = this.sessions.get(id);
    if (!session) return false;
    session.deleted = true;
    if (!this.isTerminal(session)) {
      session.status = "killed";
      this.kill(session);
      this.emit(session, { type: "deleted", status: session.status });
    }
    this.sessions.delete(id);
    return true;
  }

  killSession(id: string): Promise<boolean> {
    return this.delete(id);
  }

  async executeSandbox(options: SandboxExecuteOptions): Promise<SandboxExecuteResult> {
    if (!options || typeof options.code !== "string" || options.code.length === 0) {
      throw new Error("code is required");
    }
    const overallStartedAt = Date.now();
    const language = options.language ?? 'cpp';
    const configuredRunCount = options.runs?.length ?? 1;
    // Cold compilation gets a separate grace period; each student run keeps its own timeout.
    const overallTimeoutMs = Math.max(10_000, Math.min(30_000, (options.timeoutMs ?? this.limits.runTimeoutMs) * Math.min(configuredRunCount, 4)));
    const directory = await mkdtemp(path.join(tmpdir(), "codeplay-sandbox-"));
    const maxFiles = boundedInteger(options.maxFiles, this.limits.maxFiles, this.limits.maxFiles);
    try {
      const withRuntimeShim = options.randomValues !== undefined || options.timeValue !== undefined;
      await this.prepareDirectory(directory, options.code, options.initialFiles, options.randomValues, options.timeValue, maxFiles, withRuntimeShim, language);
      const compilation = await this.compile(directory, options.timeValue, withRuntimeShim, options.signal, language);
      if (compilation.exitCode !== 0 || compilation.timedOut) {
        return {
          success: false,
          status: compilation.timedOut ? "timeout" : "compile_error",
          compileStdout: compilation.stdout,
          compileStderr: compilation.stderr,
          compileError: compilation.stderr || compilation.stdout || "Compilation failed",
          runs: [],
          results: [],
          files: await this.collectFiles(directory, maxFiles),
        };
      }

      const configuredRuns = options.runs?.length ? options.runs : [{}];
      if (configuredRuns.length > 100) throw new Error("At most 100 runs are allowed");
      const defaultRunTimeoutMs = boundedInteger(options.timeoutMs, this.limits.runTimeoutMs, this.limits.maxTimeoutMs);
      const results: SandboxRunResult[] = [];
      let finalFiles: Record<string, string> = {};
      for (let index = 0; index < configuredRuns.length; index += 1) {
        const configured = typeof configuredRuns[index] === "string"
          ? { input: configuredRuns[index] as string }
          : configuredRuns[index] as SandboxRun;
        const input = configured.input ?? configured.value ?? "";
        if (input.length > this.limits.maxOutputBytes) throw new Error("Run input is too large");
        if (options.signal?.aborted || Date.now() - overallStartedAt > overallTimeoutMs) {
          results.push({
            index,
            run: index + 1,
            stdout: '',
            stderr: 'Execution timed out',
            output: '',
            exitCode: null,
            code: null,
            signal: null,
            timedOut: true,
            error: 'Execution timed out',
          files: (await this.collectFilesWithError(directory, maxFiles)).files,
          });
          break;
        }
        const timeoutMs = Math.min(
          boundedInteger(configured.timeoutMs ?? options.timeoutMs, this.limits.runTimeoutMs, this.limits.maxTimeoutMs),
          defaultRunTimeoutMs,
        );
        const execution = await this.runCommand(
          directory,
          language === 'python'
            ? [this.pythonExecutable, "-u", "/work/main.py", ...(configured.args ?? []).map(String)]
            : ["/work/program", ...(configured.args ?? []).map(String)],
          input,
          timeoutMs,
          options.timeValue,
          options.signal,
          maxFiles,
          language,
        );
        const collection = await this.collectFilesWithError(directory, maxFiles);
        const files = collection.files;
        if (collection.error) {
          results.push({
            index,
            run: index + 1,
            stdout: execution.stdout,
            stderr: execution.stderr,
            output: execution.stdout,
            exitCode: execution.exitCode,
            code: execution.exitCode,
            signal: execution.signal,
            timedOut: execution.timedOut,
            error: collection.error,
            files,
          });
          break;
        }
        finalFiles = files;
        const expected = configured.expectedFiles ?? options.expectedFiles;
        const result: SandboxRunResult = {
          index,
          run: index + 1,
          stdout: execution.stdout,
          stderr: execution.stderr,
          output: execution.stdout,
          exitCode: execution.exitCode,
          code: execution.exitCode,
          signal: execution.signal,
          timedOut: execution.timedOut,
          files,
        };
        if (execution.error) result.error = execution.error;
        else if (execution.timedOut) result.error = "Execution timed out";
        else if (execution.exitCode !== 0) result.error = execution.stderr || `Process exited with code ${execution.exitCode}`;
        if (expected) result.expectedFiles = this.checkExpectedFiles(expected, files);
        results.push(result);
      }
      const timedOut = results.some((result) => result.timedOut);
      const runtimeError = results.some((result) => result.exitCode !== 0 || Boolean(result.error));
      const expectationsFailed = results.some((result) =>
        Object.values(result.expectedFiles ?? {}).some((check) => !check.passed));
      return {
        success: !timedOut && !runtimeError && !expectationsFailed,
        status: timedOut ? "timeout" : runtimeError || expectationsFailed ? "runtime_error" : "completed",
        compileStdout: compilation.stdout,
        compileStderr: compilation.stderr,
        runs: results,
        results,
        files: finalFiles,
      };
    } finally {
      await this.removeDirectory(directory);
    }
  }

  execute(options: SandboxExecuteOptions): Promise<SandboxExecuteResult> {
    return this.executeSandbox(options);
  }

  private async removeDirectory(directory: string): Promise<void> {
    try {
      await chmod(directory, 0o700).catch(() => undefined);
      await rm(directory, { recursive: true, force: true });
    } catch {
      // Best-effort cleanup only; permissions or an already removed directory
      // must never crash the application or produce an unhandled rejection.
    }
  }

  async dispose(): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.timer) clearTimeout(session.timer);
      if (session.cleanupTimer) clearTimeout(session.cleanupTimer);
      this.kill(session);
      session.listeners.forEach((listener) => listener());
      await this.removeDirectory(session.directory);
    }
    this.sessions.clear();
    for (const workspace of this.workspaces.values()) await this.removeDirectory(workspace.directory);
    this.workspaces.clear();
    this.emitter.removeAllListeners();
  }

  private snapshot(session: InternalSession): InteractiveSessionSnapshot {
    return {
      id: session.id,
      sessionId: session.id,
      status: session.status,
      exitCode: session.exitCode,
      signal: session.signal,
      timedOut: session.timedOut,
      nextEventId: session.events.length ? session.events[session.events.length - 1].id : 0,
      compileOutput: session.compileOutput,
      startedAt: session.startedAt,
    };
  }

  private isTerminal(session: InternalSession): boolean {
    return session.status === "exited" || session.status === "error" || session.status === "killed";
  }

  private emit(session: InternalSession, event: Omit<InteractiveEvent, "id" | "sessionId" | "timestamp">): void {
    const complete: InteractiveEvent = {
      ...event,
      id: session.events.length ? session.events[session.events.length - 1].id + 1 : 1,
      sessionId: session.id,
      timestamp: Date.now(),
    };
    session.events.push(complete);
    if (session.events.length > 2_000) session.events.splice(0, session.events.length - 2_000);
    this.emitter.emit(`event:${session.id}`, complete);
    session.listeners.forEach((listener) => listener());
  }

  private async prepareDirectory(
    directory: string,
    code: string,
    initialFiles: InitialFiles | undefined,
    randomValues: number[] | undefined,
    timeValue: number | undefined,
    maxFiles: number,
    withRuntimeShim: boolean,
    language: ProgrammingLanguage = 'cpp',
  ): Promise<void> {
    if (Buffer.byteLength(code, "utf8") > 50 * 1024) throw new Error("Source code is too large");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, language === 'python' ? "main.py" : "main.cpp"), code, { mode: 0o600 });
    if (withRuntimeShim && language === 'cpp') {
      await writeFile(path.join(directory, ".codeplay-runtime.cpp"), runtimeSource(randomValues, timeValue), { mode: 0o600 });
    }
    const files = normalizeFiles(initialFiles);
    if (files.length > maxFiles) throw new Error(`At most ${maxFiles} initial files are allowed`);
    let totalBytes = Buffer.byteLength(code) + Buffer.byteLength(runtimeSource(randomValues, timeValue));
    for (const file of files) {
      const relative = safeRelativePath(file.path);
      if (!relative.endsWith('.txt')) throw new Error(`Only .txt files are allowed: ${relative}`);
      if (typeof file.content !== "string") throw new Error(`File content must be text: ${relative}`);
      const bytes = Buffer.byteLength(file.content);
      if (bytes > 10 * 1024) throw new Error(`File is too large: ${relative}`);
      totalBytes += bytes;
      if (totalBytes > this.limits.maxTotalFileBytes) throw new Error("Initial files exceed the total size limit");
      const destination = path.join(directory, relative);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, file.content, { mode: 0o600 });
    }
  }

  private bwrapBase(directory: string, timeValue?: number, language: ProgrammingLanguage = 'cpp'): { command: string; args: string[]; env: NodeJS.ProcessEnv } {
    const args = [
      "--unshare-all",
      "--die-with-parent",
      "--new-session",
      "--ro-bind", "/usr", "/usr",
      "--ro-bind", "/bin", "/bin",
      "--tmpfs", "/tmp",
      "--proc", "/proc",
      "--dev", "/dev",
      "--bind", directory, "/work",
      "--chdir", "/work",
      "--clearenv",
      "--setenv", "PATH", "/usr/local/bin:/usr/bin:/bin",
      "--setenv", "HOME", "/tmp",
      "--setenv", "TMPDIR", "/tmp",
      "--setenv", "LANG", language === 'python' ? "C.UTF-8" : "C",
      "--setenv", "LC_ALL", language === 'python' ? "C.UTF-8" : "C",
      ...(language === 'python' ? ["--setenv", "PYTHONUTF8", "1", "--setenv", "PYTHONDONTWRITEBYTECODE", "1"] : []),
      "--setenv", "SOURCE_DATE_EPOCH", String(Math.trunc(timeValue ?? 1_700_000_000)),
    ];
    for (const libraryPath of ["/lib", "/lib64"]) {
      // These paths exist on supported Linux runners; binding a symlink is valid for bwrap.
      args.unshift("--ro-bind", libraryPath, libraryPath);
    }
    return { command: this.bwrapExecutable, args, env: minimalEnvironment(timeValue, language) };
  }

  private watchDirectoryBudget(directory: string, maxFiles: number, onViolation: () => void): () => void {
    let stopped = false;
    let violated = false;
    const check = async () => {
      if (stopped || violated) return;
      try {
        const entries = await readdir(directory, { withFileTypes: true });
        const artifacts = entries.filter((entry) => !['main.cpp', 'main.py', 'program', '.codeplay-runtime.cpp'].includes(entry.name));
        if (artifacts.length > maxFiles || artifacts.some((entry) => !entry.isFile() || !entry.name.endsWith('.txt'))) {
          violated = true;
          onViolation();
          return;
        }
        let totalBytes = 0;
        for (const entry of artifacts) {
          const information = await stat(path.join(directory, entry.name));
          totalBytes += information.size;
          if (information.size > 10 * 1024 || totalBytes > 64 * 1024) {
            violated = true;
            onViolation();
            return;
          }
        }
      } catch {
        // The directory can disappear during normal cleanup; there is nothing to watch.
      }
    };
    const timer = setInterval(() => { void check(); }, 25);
    timer.unref();
    void check();
    return () => { stopped = true; clearInterval(timer); };
  }

  private killChildProcess(child: ChildProcess): void {
    if (child.exitCode !== null || child.killed) return;
    if (typeof child.pid !== 'number') {
      child.kill('SIGKILL');
      return;
    }
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      child.kill('SIGKILL');
    }
  }

  private async compile(directory: string, timeValue: number | undefined, withRuntimeShim: boolean, signal?: AbortSignal, language: ProgrammingLanguage = 'cpp'): Promise<CompileResult> {
    const base = this.bwrapBase(directory, timeValue, language);
    const compilerArgs = language === 'python'
      ? [this.pythonExecutable, "-c", "from pathlib import Path; compile(Path('/work/main.py').read_text(encoding='utf-8'), '/work/main.py', 'exec')"]
      : [
        this.cxxExecutable,
        "-std=c++17",
        "-O0",
        "-pipe",
        "/work/main.cpp",
        ...(withRuntimeShim ? ["/work/.codeplay-runtime.cpp"] : []),
        "-o",
        "/work/program",
      ];
    const result = await this.spawnCaptured({
      ...base,
      args: [
        ...base.args,
        "--",
        "prlimit",
        "--as=536870912",
        "--nproc=64",
        "--nofile=128",
        "--fsize=10485760",
        "--cpu=15",
        ...compilerArgs,
      ],
      input: "",
      timeoutMs: this.limits.compileTimeoutMs,
      signal,
      directory,
      maxFiles: 5,
    });
    return {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: result.exitCode,
      timedOut: result.timedOut,
    };
  }

  private runCommand(directory: string, command: string[], input: string, timeoutMs: number, timeValue?: number, signal?: AbortSignal, maxFiles?: number, language: ProgrammingLanguage = 'cpp'): Promise<CommandResult> {
    const base = this.bwrapBase(directory, timeValue, language);
    return this.spawnCaptured({
      ...base,
      args: [...base.args, "--", ...command],
      input,
      timeoutMs,
      signal,
      directory,
      maxFiles,
    });
  }

  private spawnCaptured(options: {
    command: string;
    args: string[];
    env: NodeJS.ProcessEnv;
    input: string;
    timeoutMs: number;
    signal?: AbortSignal;
    directory?: string;
    maxFiles?: number;
  }): Promise<CommandResult> {
    return new Promise((resolve, reject) => {
      const child = spawn(options.command, options.args, {
        env: options.env,
        cwd: tmpdir(),
        detached: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      let outputBytes = 0;
      const stopWatch = options.directory
        ? this.watchDirectoryBudget(options.directory, options.maxFiles ?? 5, () => {
          this.killChildProcess(child);
          finish({
            stdout,
            stderr,
            exitCode: null,
            signal: 'SIGKILL',
            timedOut: false,
            error: 'file_limit_exceeded',
          });
        })
        : () => undefined;
      let timedOut = false;
      let settled = false;
      const finish = (result: CommandResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        stopWatch();
        resolve(result);
      };
      const killGroup = () => {
        if (!child.pid) return;
        try { process.kill(-child.pid, "SIGKILL"); } catch { /* already exited */ }
      };
      const timer = setTimeout(() => {
        timedOut = true;
        killGroup();
      }, options.timeoutMs);
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        outputBytes += Buffer.byteLength(chunk);
        if (outputBytes <= this.limits.maxOutputBytes) stdout += chunk;
        else killGroup();
      });
      child.stderr.on("data", (chunk: string) => {
        outputBytes += Buffer.byteLength(chunk);
        if (outputBytes <= this.limits.maxOutputBytes) stderr += chunk;
        else killGroup();
      });
      child.once("error", (error) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(error);
        }
      });
      child.once("exit", (exitCode, signal) => finish({
        stdout,
        stderr,
        exitCode,
        signal: signal ?? inferSignalFromExitCode(exitCode),
        timedOut,
      }));
    child.stdin.once("error", () => { /* a process may exit before consuming input */ });
    child.stdin.end(options.input);
  });
}

  private launch(session: InternalSession): void {
    const base = this.bwrapBase(session.directory, undefined, session.language);
    const child = spawn(base.command, [
      ...base.args,
      "--",
      "prlimit",
      "--as=134217728",
      "--nproc=32",
      "--nofile=64",
      "--fsize=10240",
      "--cpu=2",
      ...(session.language === 'python'
        ? [this.pythonExecutable, "-u", "/work/main.py"]
        : ["/work/program"]),
    ], {
      env: base.env,
      cwd: tmpdir(),
      detached: true,
      stdio: ["pipe", "pipe", "pipe"],
      signal: session.abortSignal,
    });
    session.child = child;
    const stopWatch = this.watchDirectoryBudget(session.directory, session.maxFiles, () => {
      this.emit(session, { type: 'error', phase: 'runtime', message: 'file_limit_exceeded' });
      this.kill(session);
    });
    // Keep the process "running" until an actual prompt (or the no-output
    // fallback) arrives, so clients never show an empty input box first.
    session.status = "running";
    session.startedAt = Date.now();
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    const output = (stream: "stdout" | "stderr", chunk: string) => {
      if (this.isTerminal(session)) return;
      if (session.inputPromptTimer) {
        clearTimeout(session.inputPromptTimer);
        session.inputPromptTimer = null;
      }
      session.outputBytes += Buffer.byteLength(chunk);
      if (session.outputBytes > this.limits.maxOutputBytes) {
        session.status = "error";
        this.emit(session, { type: "error", phase: "runtime", message: "Output limit exceeded" });
        this.kill(session);
        return;
      }
      this.emit(session, { type: "output", stream, data: chunk });
      if (session.expectsInput) {
        this.awaitInput(session);
      }
    };
    child.stdout.on("data", (chunk: string) => output("stdout", chunk));
    child.stderr.on("data", (chunk: string) => output("stderr", chunk));
    child.stdin.on("error", (error) => {
      if (!this.isTerminal(session)) {
        this.emit(session, { type: "error", phase: "runtime", message: error.message });
      }
    });
    if (session.stdin) child.stdin.write(session.stdin);
    child.once("error", (error) => {
      if (session.timer) clearTimeout(session.timer);
      session.status = "error";
      this.emit(session, { type: "error", phase: "runtime", message: error.message });
      this.scheduleCleanup(session);
    });
    child.once("exit", (code, signal) => {
      stopWatch();
      if (session.timer) clearTimeout(session.timer);
      if (session.inputPromptTimer) {
        clearTimeout(session.inputPromptTimer);
        session.inputPromptTimer = null;
      }
      session.child = null;
      session.exitCode = code;
      session.signal = signal ?? inferSignalFromExitCode(code);
      if (session.status !== "error" && session.status !== "killed") {
        session.status = session.timedOut || session.deleted ? "killed" : "exited";
      }
      void this.collectFiles(session.directory, session.maxFiles)
        .then((files) => {
          this.emit(session, {
            type: "exit",
            code,
            exitCode: code,
            signal: session.signal,
            timedOut: session.timedOut,
            status: session.status,
            files,
          });
          this.emit(session, { type: "files", files });
        })
        .catch((error: unknown) => this.emit(session, {
          type: "error",
          phase: "runtime",
          message: error instanceof Error ? error.message : String(error),
        }))
        .finally(() => this.scheduleCleanup(session));
    });
    this.armTimer(session, session.timeoutMs);
    if (session.expectsInput) this.awaitSilentInput(session, 750, () => session.outputBytes === 0);
  }

  private armTimer(session: InternalSession, ms: number): void {
    if (session.timer) clearTimeout(session.timer);
    session.timer = setTimeout(() => {
      session.timedOut = true;
      session.status = "killed";
      this.emit(session, { type: "error", phase: "runtime", message: "Execution timed out", timedOut: true });
      this.kill(session);
    }, ms);
  }

  private awaitInput(session: InternalSession): void {
    session.status = "awaiting_input";
    this.armTimer(session, this.limits.inputWaitMs);
    this.emit(session, { type: "awaiting_input", status: session.status });
  }

  private awaitSilentInput(session: InternalSession, delayMs: number, stillSilent: () => boolean): void {
    if (session.inputPromptTimer) clearTimeout(session.inputPromptTimer);
    session.inputPromptTimer = setTimeout(() => {
      session.inputPromptTimer = null;
      if (session.child && !this.isTerminal(session) && stillSilent()) this.awaitInput(session);
    }, delayMs);
    session.inputPromptTimer.unref();
  }

  private kill(session: InternalSession): void {
    if (session.timer) {
      clearTimeout(session.timer);
      session.timer = null;
    }
    if (session.inputPromptTimer) {
      clearTimeout(session.inputPromptTimer);
      session.inputPromptTimer = null;
    }
    const child = session.child;
    if (!child) return;
    if (child.pid) {
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* process group already gone */ }
    } else {
      child.kill("SIGKILL");
    }
  }

  private scheduleCleanup(session: InternalSession): void {
    if (session.cleanupTimer) clearTimeout(session.cleanupTimer);
    session.listeners.forEach((listener) => listener());
    session.cleanupTimer = setTimeout(() => {
      void this.removeDirectory(session.directory).finally(() => {
        for (const [key, workspace] of this.workspaces) {
          if (workspace.directory === session.directory) this.workspaces.delete(key);
        }
        this.sessions.delete(session.id);
        this.emitter.removeAllListeners(`event:${session.id}`);
      });
    }, this.limits.sessionTtlMs);
    session.cleanupTimer.unref();
  }

  private async collectFilesWithError(directory: string, maxFiles: number): Promise<{ files: Record<string, string>; error?: string }> {
    try {
      return { files: await this.collectFiles(directory, maxFiles) };
    } catch (error) {
      return { files: {}, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async collectFiles(directory: string, maxFiles: number): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    let totalBytes = 0;
    const walk = async (relativeDirectory: string): Promise<void> => {
      const entries = await readdir(path.join(directory, relativeDirectory), { withFileTypes: true });
      entries.sort((left, right) => left.name.localeCompare(right.name));
      for (const entry of entries) {
        const relative = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name;
        if (INTERNAL_NAMES.has(relative) || relative.startsWith(".codeplay-")) continue;
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          await walk(relative);
          continue;
        }
        if (!entry.isFile() || !relative.endsWith('.txt')) throw new Error('file_limit_exceeded');
        if (Object.keys(result).length >= maxFiles) throw new Error('file_limit_exceeded');
        const information = await stat(path.join(directory, relative));
        if (information.size > 10 * 1024) throw new Error('file_limit_exceeded');
        totalBytes += information.size;
        if (totalBytes > this.limits.maxTotalFileBytes) throw new Error('file_limit_exceeded');
        const handle = await open(path.join(directory, relative), "r");
        try {
          const buffer = Buffer.alloc(information.size);
          await handle.read(buffer, 0, information.size, 0);
          result[relative] = buffer.toString("utf8");
        } finally {
          await handle.close();
        }
      }
    };
    await walk("");
    return result;
  }

  private checkExpectedFiles(
    expected: string[] | Record<string, string>,
    files: Record<string, string>,
  ): Record<string, { expected: string; actual: string | null; passed: boolean }> {
    const expectations = Array.isArray(expected)
      ? Object.fromEntries(expected.map((filePath) => [filePath, null]))
      : expected;
    return Object.fromEntries(Object.entries(expectations).map(([filePath, expectedContent]) => {
      const relative = safeRelativePath(filePath);
      const actual = Object.prototype.hasOwnProperty.call(files, relative) ? files[relative] : null;
      return [relative, {
        expected: expectedContent ?? "",
        actual,
        passed: actual !== null && (expectedContent === null || actual === expectedContent),
      }];
    }));
  }
}

export const interactiveRunner = new InteractiveRunner();

export function startInteractiveSession(options: InteractiveStartOptions) {
  return interactiveRunner.start(options);
}

export function executeSandbox(options: SandboxExecuteOptions) {
  return interactiveRunner.executeSandbox(options);
}

export default interactiveRunner;
