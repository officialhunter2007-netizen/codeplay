export type ProgrammingLanguage = 'cpp' | 'python';

export interface ReferenceOutputRequest {
  /** Executable source kept out of the student editor and run by the real server. */
  code: string;
  label: string;
  stdin?: string;
  /** طرفية ذهبية يكتب فيها الطالب ليجرب البرنامج. */
  terminal?: boolean;
  /** الطرفية الذهبية تأخذ نصف العمود بجانب نتيجة الطالب. */
  split?: boolean;
  /** Used only for checking/feedback; the visible panel always shows server stdout. */
  expectedOutput?: string;
}

export type Emotion =
  | 'welcome'
  | 'happy'
  | 'thinking'
  | 'surprised'
  | 'proud'
  | 'encouraging'
  | 'empathetic'
  | 'playful'
  | 'waiting';

export type SpotlightTarget =
  | 'editor'
  | 'run_button'
  | 'output'
  | 'input_field'
  | 'challenge_title'
  | 'progress_bar';

export interface CodeRange {
  line: number;
  from: number;
  to: number;
  endLine?: number;
  style?: 'glow' | 'soft' | 'error';
}

export interface HighlightAnchor {
  anchor: string;
  line?: number;
  occurrence?: number;
  style?: CodeRange['style'];
}

export interface CompilerDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'note';
  message: string;
}

export interface ExecutionResult {
  ok: boolean;
  stdout: string;
  /** Full output remains bounded by the server and is used only for explicit expansion. */
  fullStdout?: string;
  outputTotalLines?: number;
  outputTruncated?: boolean;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  /** Real process termination signal; never printed as a system diagnostic. */
  signal?: string | null;
  timedOut: boolean;
  durationMs: number;
  error?: string;
  diagnostics?: CompilerDiagnostic[];
  /** Files left in the sandbox after all requested runs have completed. */
  files?: Record<string, string>;
}

export interface InputRules {
  /** Minimum whitespace-separated values accepted by C++ cin extraction. */
  minTokens?: number;
  /** Zero-based token positions that must be finite numbers greater than zero. */
  positiveTokens?: number[];
}

export type CheckCondition =
  | { type: 'output_equals'; value: string; ignoreWhitespace?: boolean }
  | { type: 'output_contains' | 'code_contains' | 'code_not_contains'; value: string }
  | { type: 'output_contains_all'; values: string[] }
  | { type: 'output_matches_regex' | 'code_matches_regex' | 'input_matches_regex'; pattern: string; flags?: string; stripComments?: boolean }
  | { type: 'ran_without_error' | 'has_compile_error' | 'code_changed' }
  | { type: 'code_changed_in_range'; range?: CodeRange }
  | { type: 'input_count'; count: number }
  | { type: 'output_lines_at_least'; count: number }
  | { type: 'output_equals_trim_end'; value: string; ignoreCase?: boolean; /** الكلام قبل الأرقام من اختيار الطالب. */ freeLabels?: boolean }
  /** values: إن وُجدت يكفي أن يظهر كل منها في الناتج، مهما كانت صياغة النصوص حولها. */
  | { type: 'custom_tests'; tests: Array<{ input: string; expected: string; hidden?: boolean; values?: string[] }>; inputRules?: InputRules }
  | { type: 'behaves_like'; referenceCode: string; tests: Array<{ input: string; hidden?: boolean }>; inputRules?: InputRules }
  | {
    type: 'mutate_and_run';
    referenceCode: string;
    tests: Array<{
      input: string;
      hidden?: boolean;
      replacements?: Array<{ from: string; to: string }>;
      randomValues?: number[];
      timeValue?: number;
      initialFiles?: Record<string, string>;
      runs?: Array<{
        input: string;
        expectedFiles?: Record<string, string>;
        hidden?: boolean;
      }>;
      expectedFiles?: Record<string, string>;
    }>;
    inputRules?: InputRules;
  }
  | {
    type: 'code_structure';
    rule: 'for' | 'while' | 'nested-loops' | 'function' | 'call' | 'return' | 'array' | 'array-access' | 'if' | 'else'       | 'variable-outside-loop'
      | 'cin-in-loop'
      | 'srand'
      | 'secret-outside-loop'
      | 'try'
      | 'catch'
      | 'throw'
      | 'reference-parameter'
      | 'pointer-declaration'
      | 'address-of'
      | 'pointer-dereference'
      | 'null-pointer-check'
      | 'return-outside-loop'
      | 'function-calls-function';
    name?: string;
    minimum?: number;
    beforeMain?: boolean;
    parameters?: number;
    returnsValue?: boolean;
    insideLoop?: boolean;
    inMain?: boolean;
    functionName?: string;
    calleeName?: string;
  }
  | { type: 'all'; conditions: CheckCondition[] }
  | { type: 'any'; conditions: CheckCondition[] }
  | { type: 'not'; condition: CheckCondition };

export interface BehavioralEvidence {
  customTestResults: boolean[];
  referenceOutputs: string[];
  primaryRunPassed?: boolean;
}

export interface CheckContext {
  code: string;
  initialCode: string;
  output: string;
  result?: ExecutionResult;
  inputCount?: number;
  /** ما كتبه الطالب للبرنامج في هذا التشغيل. */
  input?: string;
  customTestResults?: boolean[];
  referenceOutputs?: string[];
  behavioralResultsByCondition?: Record<string, BehavioralEvidence>;
  errorId?: string;
  mistakeId?: string;
  expectedOutput?: string;
}

export interface WaitSpec {
  event: 'next' | 'run' | 'edit' | 'choice' | 'program_input_finished' | 'time' | 'prediction' | 'interests' | 'line' | 'bug_hunt';
  check?: CheckCondition;
  on_success?: string;
  on_fail?: string;
  on_error?: Record<string, string>;
  on_wrong_output?: Record<string, string>;
  on_level_change?: Partial<Record<'struggling' | 'steady' | 'flying', string>>;
  hint_after_sec?: number;
  hints?: string[];
  time_sec?: number;
  correct_line?: number;
  concept?: string;
}

export type SceneStep =
  | { say: string; emotion?: Emotion; position?: 'auto' | 'top' | 'bottom' }
  | { emotion: Emotion }
  | { spotlight: SpotlightTarget }
  | { clear_spotlight: true }
  | { highlight_range: CodeRange }
  | { highlight_ranges: { ranges: CodeRange[]; style?: CodeRange['style'] } }
  | { highlight_texts: { anchors: HighlightAnchor[] } }
  | { highlight_text: { anchor: string; line?: number; style?: CodeRange['style'] } }
  | { highlight_output: { from?: number; to?: number } | true }
  | { clear_highlights: true }
  | { blur: { target: 'editor' | 'output'; range?: CodeRange } }
  | { unblur: { target: 'editor' | 'output' } }
  | { annotate: { range: CodeRange; label: string } }
  | { set_code: { code: string; mode: 'instant' | 'typewriter'; keep_output?: boolean } }
  | { edit_range: { range: CodeRange; new_text: string } }
  | { insert_at: { line: number; text: string } }
  | { delete_range: { range: CodeRange } }
  /** يضيف نصاً قبل أول سطر يحتوي anchor، دون المساس ببقية الكود. */
  | { insert_before: { anchor: string; text: string } }
  | { clear_code: true }
  | { restore_code: { snapshot_id: string } }
  | { snapshot: { id: string } }
  | { set_editable: boolean }
  | { lock_ranges: { ranges: CodeRange[] } }
  | { unlock_ranges: true }
  | { run: { auto_input?: string } }
  | { teacher_demo: { code: string } }
  | { reference_output: ReferenceOutputRequest }
  | { wait_for: WaitSpec }
  | { give_task: { text: string; check: CheckCondition; hints: string[]; on_success?: string; on_fail?: string } }
  | { ask_choice: { question: string; options: Array<{ id: string; label: string; next?: string }> } }
  | { celebrate: { level: 'small' | 'medium' | 'high' } }
  | { mark_concept_learned: { concept_id: string } }
  | { award_stars: { count: 1 | 2 | 3 } }
  | { complete_challenge: true }
  | { step_through: { speed?: number } }
  | { show_variables: { vars: Array<{ name: string; value: string }> } }
  | { show_diagram: { type: string; data: unknown } }
  | { inject_bug: { range: CodeRange; bug: string } }
  | { split_view: { layout: 'side-by-side' | 'stacked'; otherCode?: string } }
  | { diff_output: { expected?: string; mode?: 'exact' | 'leading_spaces' | 'whitespace' } }
  | { show_target: { output?: string; label: string } }
  | { explain_error: { error_id: string; level: 1 | 2 | 3 } }
  | { ghost_code: { range: CodeRange; text: string } }
  | { suggest_fix: { range: CodeRange; text: string; requires_consent: boolean } }
  | { reveal_hint: { level: 0 | 1 | 2 | 3 } }
  | { branch_by_level: { map: Partial<Record<'struggling' | 'steady' | 'flying', string>> } }
  | { adapt_difficulty: { delta: -1 | 1 } }
  | { add_bonus: { task_id: string } }
  | { offer_help: { style: 'hint' | 'alternative' | 'example' } }
  | { rewind_scene: { scene_id: string } }
  | { predict_output: { concept: string; distractors?: string[] } }
  | { reveal_output: { prediction?: string } }
  | { record_prediction: { result: 'hit' | 'miss'; concept: string } }
  | { ask_interests: true }
  | { quick_check: { question_id: string } }
  | { start_bug_hunt: { bug_id: string; level?: 'easy' | 'normal' | 'hard' } }
  | { goto: { scene_id: string } };

export interface Scene {
  id: string;
  title?: string;
  steps: SceneStep[];
  next?: string;
  predict?: boolean;
  checkpoint?: boolean;
  /** تحدٍّ يراقبه المعلم بصمت: لا تشخيص ولا تلميح ولا إصلاح، وتبقى المهمة ظاهرة. */
  silent_coach?: boolean;
  /** اسم زر المساعدة في هذا المشهد بدل «لم أفهم». */
  help_label?: string;
  personalizable?: boolean;
  allowed_tools?: string[];
  goal?: string;
  misconceptions?: string[];
}

export interface Challenge {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  description: string;
  learn: string;
  duration: string;
  icon: string;
  starterCode: string;
  scenes: Scene[];
}

export interface EngineEvent {
  type: WaitSpec['event'];
  result?: ExecutionResult;
  choice?: string;
  line?: number;
}
