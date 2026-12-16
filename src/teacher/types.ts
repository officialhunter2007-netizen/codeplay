import type { CodeRange, ExecutionResult } from '../types/scene';

export type TeacherLevel = 1 | 2 | 3;
export type TeacherSource =
  | 'local_template' | 'model_verified' | 'authoritative_override'
  | 'scene_script' | 'cache' | 'fallback' | 'intervention'
  | 'output_friendly' | 'run_review' | 'mock' | 'narration';
export type FixCertificate = 'deterministic' | 'compile_verified' | 'none';
export type DiagnosticOrigin = 'compiler' | 'lexer' | 'arabic_guard' | 'runtime' | 'logic';
export type DiagnosticClass = 'lexical' | 'preproc' | 'names' | 'stream' | 'brackets' | 'types' | 'link' | 'runtime' | 'logic';

export interface Diagnostic {
  id: string;
  language: 'cpp' | 'python';
  origin: DiagnosticOrigin;
  /** Runtime diagnostics have no meaningful source line and therefore use null. */
  line: number | null;
  column?: number;
  range?: CodeRange;
  rawMessage?: string;
  confidence: 'high' | 'medium' | 'low';
  cls: DiagnosticClass;
  candidateFix?: { range: CodeRange; replacement: string };
  params?: Record<string, string>;
}

export interface ValidatedFix {
  source: 'local' | 'model';
  errorId: string;
  range: CodeRange;
  replacement: string;
  instruction: string;
  certificate: Exclude<FixCertificate, 'none'>;
}

export interface TeacherDecision {
  schema: 1;
  root: Diagnostic | null;
  othersMayExist: boolean;
  level: TeacherLevel;
  message: string;
  highlights: CodeRange[];
  fixOffer?: ValidatedFix;
  source: TeacherSource;
  certificate: FixCertificate;
  progress?: { fixed_ids: string[]; remaining_ids: string[]; kind: 'partial' | 'complete' | 'moved' | 'worse' };
  telemetry: {
    error_ids: string[];
    attempt: number;
    concept_streak: number;
    position_streak: number;
    unclassified_count: number;
    compiler_error_count: number;
    remaining_hint: boolean;
    fix_offered: boolean;
    fix_accepted: boolean;
    fix_declined_count: number;
  };
}

export interface TeacherDecisionInput {
  code: string;
  result?: ExecutionResult | null;
  language?: 'cpp' | 'python';
  attempt?: number;
  conceptStreak?: number;
  positionStreak?: number;
  helpClicks?: number;
  fixDeclinedCount?: number;
  previousRoots?: Diagnostic[];
  studentLevel?: 'struggling' | 'steady' | 'flying';
  useLexerV2?: boolean;
  useArabicGuard?: boolean;
  useRuntimeClassifier?: boolean;
  useProgressMessage?: boolean;
  /** Available only for local logic checks; never forwarded to a model. */
  checkPassed?: boolean;
  expectedOutput?: string;
}

export interface TeachingIssue {
  id: string;
  group: string;
  cls: DiagnosticClass;
  ranges: CodeRange[];
  token: string;
  hasFix: boolean;
}

export interface TeachingPlan {
  issues: TeachingIssue[];
  batch: number[];
  totalCount: number;
  round: number;
}
