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
  | 'progress_bar'
  | 'symbols_bar';

export interface CodeRange {
  line: number;
  from: number;
  to: number;
  endLine?: number;
  style?: 'glow' | 'soft' | 'error';
}

export interface ExecutionResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  error?: string;
}

export type CheckCondition =
  | { type: 'output_equals'; value: string; ignoreWhitespace?: boolean }
  | { type: 'output_contains' | 'code_contains' | 'code_not_contains'; value: string }
  | { type: 'output_contains_all'; values: string[] }
  | { type: 'output_matches_regex' | 'code_matches_regex'; pattern: string; flags?: string }
  | { type: 'ran_without_error' | 'has_compile_error' | 'code_changed' }
  | { type: 'code_changed_in_range'; range?: CodeRange }
  | { type: 'input_count'; count: number }
  | { type: 'output_lines_at_least'; count: number }
  | { type: 'output_equals_trim_end'; value: string }
  | { type: 'custom_tests'; tests: Array<{ input: string; expected: string; hidden?: boolean }> }
  | { type: 'behaves_like'; referenceCode: string; tests: Array<{ input: string; hidden?: boolean }> }
  | { type: 'all'; conditions: CheckCondition[] }
  | { type: 'any'; conditions: CheckCondition[] }
  | { type: 'not'; condition: CheckCondition };

export interface CheckContext {
  code: string;
  initialCode: string;
  output: string;
  result?: ExecutionResult;
  inputCount?: number;
  customTestResults?: boolean[];
  referenceOutputs?: string[];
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
  | { highlight_text: { anchor: string; line?: number; style?: CodeRange['style'] } }
  | { highlight_output: { from?: number; to?: number } | true }
  | { clear_highlights: true }
  | { blur: { target: 'editor' | 'output'; range?: CodeRange } }
  | { unblur: { target: 'editor' | 'output' } }
  | { annotate: { range: CodeRange; label: string } }
  | { set_code: { code: string; mode: 'instant' | 'typewriter' } }
  | { edit_range: { range: CodeRange; new_text: string } }
  | { insert_at: { line: number; text: string } }
  | { delete_range: { range: CodeRange } }
  | { clear_code: true }
  | { restore_code: { snapshot_id: string } }
  | { snapshot: { id: string } }
  | { set_editable: boolean }
  | { lock_ranges: { ranges: CodeRange[] } }
  | { unlock_ranges: true }
  | { run: { auto_input?: string } }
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
  | { tap_line_question: { question: string; correct_line: number } }
  | { start_bug_hunt: { bug_id: string; level?: 'easy' | 'normal' | 'hard' } }
  | { goto: { scene_id: string } };

export interface Scene {
  id: string;
  title?: string;
  steps: SceneStep[];
  next?: string;
  predict?: boolean;
  checkpoint?: boolean;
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
