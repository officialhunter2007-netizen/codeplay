import { evaluateCheck } from './checks';
import type { LearningLevel } from './StudentObserver';
import type {
  CheckContext,
  CodeRange,
  Emotion,
  EngineEvent,
  ExecutionResult,
  Scene,
  SceneStep,
  SpotlightTarget,
  WaitSpec,
} from '../types/scene';

export interface SceneEngineHost {
  getContext(result?: ExecutionResult): CheckContext;
  say(text: string, emotion?: Emotion): void;
  setEmotion(emotion: Emotion): void;
  spotlight(target: SpotlightTarget | null): void;
  highlightRange(range: CodeRange): void;
  highlightText(anchor: string, line?: number, style?: CodeRange['style']): void;
  highlightOutput(range?: { from?: number; to?: number }): void;
  clearHighlights(): void;
  blur(target: 'editor' | 'output', range?: CodeRange): void;
  unblur(target: 'editor' | 'output'): void;
  annotate(range: CodeRange, label: string): void;
  setCode(code: string, mode: 'instant' | 'typewriter'): Promise<void>;
  editRange(range: CodeRange, text: string): void;
  insertAt(line: number, text: string): void;
  deleteRange(range: CodeRange): void;
  clearCode(): void;
  snapshot(id: string): void;
  restoreCode(id: string): void;
  setEditable(editable: boolean): void;
  lockRanges(ranges: CodeRange[]): void;
  unlockRanges(): void;
  run(autoInput?: string): Promise<void>;
  onSceneChange(scene: Scene, index: number, total: number): void;
  onWaiting(wait: WaitSpec | null): void;
  onChoices(choices: Array<{ id: string; label: string; next?: string }>): void;
  onCelebrate(level: 'small' | 'medium' | 'high'): void;
  onConcept(conceptId: string): void;
  onStars(count: 1 | 2 | 3): void;
  onComplete(): void;
  onError(message: string): void;
  onProgress(sceneId: string, stepIndex: number): void;
  stepThrough?(speed?: number): Promise<void>;
  showVariables?(vars: Array<{ name: string; value: string }>): void;
  showDiagram?(type: string, data: unknown): void;
  injectBug?(range: CodeRange, bug: string): Promise<void>;
  splitView?(layout: 'side-by-side' | 'stacked', otherCode?: string): void;
  diffOutput?(expected?: string, mode?: 'exact' | 'leading_spaces' | 'whitespace'): void;
  showTarget?(output: string | undefined, label: string): void;
  explainError?(errorId: string, level: 1 | 2 | 3): void;
  ghostCode?(range: CodeRange, text: string, requiresConsent?: boolean): void;
  suggestFix?(range: CodeRange, text: string, requiresConsent: boolean): void;
  revealHint?(level: 0 | 1 | 2 | 3): void;
  getLearningLevel?(): LearningLevel;
  adaptDifficulty?(delta: -1 | 1): void;
  addBonus?(taskId: string): void;
  offerHelp?(style: 'hint' | 'alternative' | 'example'): void;
  predictOutput?(concept: string, distractors?: string[]): void;
  revealOutput?(prediction?: string): void;
  recordPrediction?(result: 'hit' | 'miss', concept: string): void;
  askInterests?(): void;
  quickCheck?(questionId: string): Array<{ id: string; label: string; next?: string }>;
  tapLineQuestion?(question: string, correctLine: number): void;
  startBugHunt?(bugId: string, level?: 'easy' | 'normal' | 'hard'): void;
}

export class SceneEngine {
  private scenes: Scene[];
  private host: SceneEngineHost;
  private current?: Scene;
  private stepIndex = 0;
  private waiting: WaitSpec | null = null;
  private choiceOptions: Array<{ id: string; label: string; next?: string }> = [];
  private generation = 0;
  private history: string[] = [];
  private hintTimer?: ReturnType<typeof setTimeout>;
  private eventTimer?: ReturnType<typeof setTimeout>;
  private failedAttempts = 0;
  private destroyed = false;

  constructor(scenes: Scene[], host: SceneEngineHost) {
    this.scenes = scenes;
    this.host = host;
  }

  start(sceneId = this.scenes[0]?.id, addHistory = false): void {
    if (!sceneId || this.destroyed) return;
    const scene = this.scenes.find((item) => item.id === sceneId);
    if (!scene) {
      this.host.onError('تعذّر فتح هذا المشهد، لكن يمكنك متابعة التجربة.');
      return;
    }
    if (addHistory && this.current && this.current.id !== scene.id) {
      this.history.push(this.current.id);
    }
    this.generation += 1;
    this.clearTimers();
    this.waiting = null;
    this.choiceOptions = [];
    this.failedAttempts = 0;
    this.current = scene;
    this.stepIndex = 0;
    this.host.onWaiting(null);
    this.host.onChoices([]);
    this.host.onSceneChange(scene, this.scenes.indexOf(scene), this.scenes.length);
    void this.process(this.generation);
  }

  next(): void {
    if (!this.waiting || this.waiting.event !== 'next') return;
    this.resumeAfterSuccess();
  }

  notifyEdit(): void {
    if (this.waiting?.event === 'edit') void this.handleEvent({ type: 'edit' });
  }

  notifyRun(result: ExecutionResult): void {
    if (this.waiting?.event === 'run') void this.handleEvent({ type: 'run', result });
  }

  notifyInputFinished(): void {
    if (this.waiting?.event === 'program_input_finished') {
      void this.handleEvent({ type: 'program_input_finished' });
    }
  }

  choose(choiceId: string): void {
    if (this.waiting?.event !== 'choice') return;
    const choice = this.choiceOptions.find((item) => item.id === choiceId);
    if (!choice) return;
    if (choice.next) this.start(choice.next, true);
    else this.resumeAfterSuccess();
  }

  notifyPrediction(choiceId: string): void {
    if (this.waiting?.event === 'prediction') void this.handleEvent({ type: 'prediction', choice: choiceId });
  }

  notifyInterests(interests: string[]): void {
    if (this.waiting?.event === 'interests') void this.handleEvent({ type: 'interests', choice: interests.join(',') });
  }

  notifyLine(line: number): void {
    if (this.waiting?.event === 'line') void this.handleEvent({ type: 'line', line });
  }

  notifyBugHunt(): void {
    if (this.waiting?.event === 'bug_hunt') void this.handleEvent({ type: 'bug_hunt' });
  }

  cancelWait(): void {
    if (this.waiting) this.resumeAfterSuccess();
  }

  skip(): void {
    if (!this.current) return;
    this.host.onChoices([]);
    this.host.spotlight(null);
    this.host.clearHighlights();
    if (this.current.next) this.start(this.current.next, true);
  }

  replay(): void {
    if (this.current) this.start(this.current.id);
  }

  previous(): void {
    const previous = this.history.pop();
    if (previous) this.start(previous);
  }

  get canGoBack(): boolean {
    return this.history.length > 0;
  }

  get currentSceneId(): string | undefined {
    return this.current?.id;
  }

  get currentStepIndex(): number {
    return this.stepIndex;
  }

  destroy(): void {
    this.destroyed = true;
    this.generation += 1;
    this.clearTimers();
  }

  private async process(generation: number): Promise<void> {
    while (this.current && generation === this.generation && !this.destroyed) {
      const steps = this.current.steps;
      if (this.stepIndex >= steps.length) {
        if (this.current.next) {
          this.start(this.current.next, true);
        } else {
          this.host.onWaiting(null);
        }
        return;
      }

      const step = steps[this.stepIndex];
      this.host.onProgress(this.current.id, this.stepIndex);
      this.stepIndex += 1;
      const shouldPause = await this.execute(step, generation);
      if (shouldPause || generation !== this.generation) return;
    }
  }

  /** Returns true when the engine must wait for the student. */
  private async execute(step: SceneStep, generation: number): Promise<boolean> {
    try {
      if ('say' in step) this.host.say(step.say, step.emotion);
      else if ('emotion' in step) this.host.setEmotion(step.emotion);
      else if ('spotlight' in step) this.host.spotlight(step.spotlight);
      else if ('clear_spotlight' in step) this.host.spotlight(null);
      else if ('highlight_range' in step) this.host.highlightRange(step.highlight_range);
      else if ('highlight_text' in step) {
        this.host.highlightText(step.highlight_text.anchor, step.highlight_text.line, step.highlight_text.style);
      } else if ('highlight_output' in step) {
        this.host.highlightOutput(step.highlight_output === true ? undefined : step.highlight_output);
      } else if ('clear_highlights' in step) this.host.clearHighlights();
      else if ('blur' in step) this.host.blur(step.blur.target, step.blur.range);
      else if ('unblur' in step) this.host.unblur(step.unblur.target);
      else if ('annotate' in step) this.host.annotate(step.annotate.range, step.annotate.label);
      else if ('set_code' in step) await this.host.setCode(step.set_code.code, step.set_code.mode);
      else if ('edit_range' in step) this.host.editRange(step.edit_range.range, step.edit_range.new_text);
      else if ('insert_at' in step) this.host.insertAt(step.insert_at.line, step.insert_at.text);
      else if ('delete_range' in step) this.host.deleteRange(step.delete_range.range);
      else if ('clear_code' in step) this.host.clearCode();
      else if ('snapshot' in step) this.host.snapshot(step.snapshot.id);
      else if ('restore_code' in step) this.host.restoreCode(step.restore_code.snapshot_id);
      else if ('set_editable' in step) this.host.setEditable(step.set_editable);
      else if ('lock_ranges' in step) this.host.lockRanges(step.lock_ranges.ranges);
      else if ('unlock_ranges' in step) this.host.unlockRanges();
      else if ('run' in step) await this.host.run(step.run.auto_input);
      else if ('wait_for' in step) {
        this.beginWaiting(step.wait_for, generation);
        return true;
      } else if ('give_task' in step) {
        this.host.say(step.give_task.text, 'encouraging');
        this.beginWaiting({
          event: 'run',
          check: step.give_task.check,
          hints: step.give_task.hints,
          on_success: step.give_task.on_success,
          on_fail: step.give_task.on_fail,
          hint_after_sec: 35,
        }, generation);
        return true;
      } else if ('ask_choice' in step) {
        this.host.say(step.ask_choice.question, 'thinking');
        this.choiceOptions = step.ask_choice.options;
        this.host.onChoices(this.choiceOptions);
        this.beginWaiting({ event: 'choice' }, generation);
        return true;
      } else if ('celebrate' in step) this.host.onCelebrate(step.celebrate.level);
      else if ('mark_concept_learned' in step) this.host.onConcept(step.mark_concept_learned.concept_id);
      else if ('award_stars' in step) this.host.onStars(step.award_stars.count);
      else if ('complete_challenge' in step) this.host.onComplete();
      else if ('step_through' in step) await this.host.stepThrough?.(step.step_through.speed);
      else if ('show_variables' in step) this.host.showVariables?.(step.show_variables.vars);
      else if ('show_diagram' in step) this.host.showDiagram?.(step.show_diagram.type, step.show_diagram.data);
      else if ('inject_bug' in step) await this.host.injectBug?.(step.inject_bug.range, step.inject_bug.bug);
      else if ('split_view' in step) this.host.splitView?.(step.split_view.layout, step.split_view.otherCode);
      else if ('diff_output' in step) this.host.diffOutput?.(step.diff_output.expected, step.diff_output.mode);
      else if ('show_target' in step) this.host.showTarget?.(step.show_target.output, step.show_target.label);
      else if ('explain_error' in step) this.host.explainError?.(step.explain_error.error_id, step.explain_error.level);
      else if ('ghost_code' in step) this.host.ghostCode?.(step.ghost_code.range, step.ghost_code.text);
      else if ('suggest_fix' in step) this.host.suggestFix?.(step.suggest_fix.range, step.suggest_fix.text, step.suggest_fix.requires_consent);
      else if ('reveal_hint' in step) this.host.revealHint?.(step.reveal_hint.level);
      else if ('branch_by_level' in step) {
        const level = this.host.getLearningLevel?.() ?? 'steady';
        const destination = step.branch_by_level.map[level];
        if (destination) {
          this.start(destination, true);
          return true;
        }
      }
      else if ('adapt_difficulty' in step) this.host.adaptDifficulty?.(step.adapt_difficulty.delta);
      else if ('add_bonus' in step) this.host.addBonus?.(step.add_bonus.task_id);
      else if ('offer_help' in step) this.host.offerHelp?.(step.offer_help.style);
      else if ('rewind_scene' in step) {
        this.start(step.rewind_scene.scene_id, true);
        return true;
      }
      else if ('predict_output' in step) {
        this.host.predictOutput?.(step.predict_output.concept, step.predict_output.distractors);
        this.beginWaiting({ event: 'prediction', concept: step.predict_output.concept }, generation);
        return true;
      }
      else if ('reveal_output' in step) this.host.revealOutput?.(step.reveal_output.prediction);
      else if ('record_prediction' in step) this.host.recordPrediction?.(step.record_prediction.result, step.record_prediction.concept);
      else if ('ask_interests' in step) {
        this.host.askInterests?.();
        this.beginWaiting({ event: 'interests' }, generation);
        return true;
      }
      else if ('quick_check' in step) {
        this.choiceOptions = this.host.quickCheck?.(step.quick_check.question_id) ?? [];
        this.host.onChoices(this.choiceOptions);
        this.beginWaiting({ event: 'choice' }, generation);
        return true;
      }
      else if ('tap_line_question' in step) {
        this.host.tapLineQuestion?.(step.tap_line_question.question, step.tap_line_question.correct_line);
        this.beginWaiting({ event: 'line', correct_line: step.tap_line_question.correct_line }, generation);
        return true;
      }
      else if ('start_bug_hunt' in step) {
        this.host.startBugHunt?.(step.start_bug_hunt.bug_id, step.start_bug_hunt.level);
        this.beginWaiting({ event: 'bug_hunt' }, generation);
        return true;
      }
      else if ('goto' in step) {
        this.start(step.goto.scene_id, true);
        return true;
      } else {
        console.warn('CodePlay: unknown scene step ignored', step);
      }
    } catch (error) {
      console.error('CodePlay: scene step failed safely', error);
      this.host.onError('حدث عارض بسيط. تخطّيته لنكمل معاً.');
    }
    return false;
  }

  private beginWaiting(wait: WaitSpec, generation: number): void {
    this.waiting = wait;
    this.host.onWaiting(wait);
    if (wait.event === 'time') {
      this.eventTimer = setTimeout(() => {
        if (generation === this.generation) void this.handleEvent({ type: 'time' });
      }, Math.max(0, (wait.time_sec ?? 1) * 1000));
    }
    if (wait.hint_after_sec || wait.hints?.length) {
      // Add 2 s buffer so the hint never fires mid-typewriter animation.
      const delay = Math.max(10, (wait.hint_after_sec ?? 40)) * 1000 + 2000;
      this.hintTimer = setTimeout(() => {
        if (generation === this.generation && this.waiting === wait) {
          this.host.say(wait.hints?.[0] ?? 'خذ وقتك. جرّب خطوة صغيرة ثم اضغط تشغيل.', 'encouraging');
        }
      }, delay);
    }
  }

  private async handleEvent(event: EngineEvent): Promise<void> {
    const wait = this.waiting;
    if (!wait || wait.event !== event.type) return;
    const generation = this.generation;
    const context = this.host.getContext(event.result);
    const passed = wait.correct_line !== undefined
      ? event.line === wait.correct_line
      : wait.check
        ? evaluateCheck(wait.check, context)
        : true;

    if (passed) {
      const levelDestination = wait.on_level_change?.[this.host.getLearningLevel?.() ?? 'steady'];
      if (levelDestination) this.start(levelDestination, true);
      else if (wait.on_success) this.start(wait.on_success, true);
      else this.resumeAfterSuccess();
      return;
    }

    this.failedAttempts += 1;
    const errorDestination = context.errorId ? wait.on_error?.[context.errorId] : undefined;
    const mistakeDestination = context.mistakeId ? wait.on_wrong_output?.[context.mistakeId] : undefined;
    if (errorDestination || mistakeDestination) {
      this.start((errorDestination ?? mistakeDestination)!, true);
      return;
    }
    if (wait.on_fail) {
      this.start(wait.on_fail, true);
      return;
    }
    if (event.type === 'run') {
      const hintIndex = Math.min(this.failedAttempts - 1, Math.max((wait.hints?.length ?? 1) - 1, 0));
      this.host.say(wait.hints?.[hintIndex] ?? 'اقتربت! راجع الإضاءة وجرّب مرة أخرى.', 'encouraging');
    }
    if (generation !== this.generation) return;
  }

  private resumeAfterSuccess(): void {
    this.clearTimers();
    this.waiting = null;
    this.choiceOptions = [];
    this.host.onWaiting(null);
    this.host.onChoices([]);
    void this.process(this.generation);
  }

  private clearTimers(): void {
    if (this.hintTimer) clearTimeout(this.hintTimer);
    if (this.eventTimer) clearTimeout(this.eventTimer);
    this.hintTimer = undefined;
    this.eventTimer = undefined;
  }
}
