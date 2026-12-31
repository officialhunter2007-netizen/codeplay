import { evaluateCheck } from './checks';
import type { LearningLevel } from './StudentObserver';
import type {
  CheckContext,
  CodeRange,
  Emotion,
  EngineEvent,
  ExecutionResult,
  HighlightAnchor,
  Scene,
  SceneStep,
  ReferenceOutputRequest,
  SpotlightTarget,
  WaitSpec,
} from '../types/scene';

const HINT_READING_POLL_MS = 100;

function isVisualStep(step: SceneStep): boolean {
  return 'spotlight' in step || 'highlight_range' in step || 'highlight_ranges' in step || 'highlight_texts' in step || 'highlight_text' in step
    || 'highlight_output' in step || 'annotate' in step || 'blur' in step;
}

function spokenStepText(step: SceneStep): string | null {
  if ('say' in step) return step.say;
  if ('give_task' in step) return step.give_task.text;
  if ('ask_choice' in step) return step.ask_choice.question;
  return null;
}

export interface SceneEngineHost {
  getContext(result?: ExecutionResult): CheckContext;
  /** Resolves narration before a visual group and its spoken explanation are painted together. */
  prepareSay?(text: string): void | Promise<void>;
  say(text: string, emotion?: Emotion): void | Promise<void>;
  setEmotion(emotion: Emotion): void;
  spotlight(target: SpotlightTarget | null): void;
  highlightRange(range: CodeRange): void;
  highlightRanges?: (ranges: CodeRange[], style?: CodeRange['style']) => void;
  highlightTexts?: (anchors: HighlightAnchor[]) => void;
  highlightText(anchor: string, line?: number, style?: CodeRange['style']): void;
  highlightOutput(range?: { from?: number; to?: number }): void;
  clearHighlights(): void;
  blur(target: 'editor' | 'output', range?: CodeRange): void;
  unblur(target: 'editor' | 'output'): void;
  annotate(range: CodeRange, label: string): void;
  setCode(code: string, mode: 'instant' | 'typewriter', options?: { keepOutput?: boolean }): Promise<void>;
  editRange(range: CodeRange, text: string): void | Promise<unknown>;
  insertAt(line: number, text: string): void | Promise<unknown>;
  insertBefore?(anchor: string, text: string): void | Promise<unknown>;
  deleteRange(range: CodeRange): void | Promise<unknown>;
  clearCode(): void | Promise<unknown>;
  snapshot(id: string): void;
  restoreCode(id: string): void | Promise<unknown>;
  setEditable(editable: boolean): void;
  lockRanges(ranges: CodeRange[]): void;
  unlockRanges(): void;
  run(autoInput?: string): Promise<void>;
  teacherDemo?(code: string): Promise<void>;
  showReferenceOutput?(request: ReferenceOutputRequest): void;
  onSceneChange(scene: Scene, index: number, total: number): void;
  onWaiting(wait: WaitSpec | null): void;
  onChoices(choices: Array<{ id: string; label: string; next?: string }>): void;
  onCelebrate(level: 'small' | 'medium' | 'high'): void;
  onConcept(conceptId: string): void;
  onStars(count: 1 | 2 | 3): void;
  onComplete(): void;
  onError(message: string): void;
  onProgress(sceneId: string, stepIndex: number): void;
  /** An empty hint revokes the hint previously published for the old wait. */
  onHintAvailable?(hint: string, level: number): void;
  isTeacherReading?(): boolean;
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
  private hintPublished = false;
  private destroyed = false;
  private visualFresh = false;

  constructor(scenes: Scene[], host: SceneEngineHost) {
    this.scenes = scenes;
    this.host = host;
  }

  start(sceneId = this.scenes[0]?.id, addHistory = false, resumeStep = 0): void {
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
    this.revokeHint();
    this.waiting = null;
    this.choiceOptions = [];
    this.current = scene;
    // Saved progress points at the step to execute. If a scene shrank since the
    // save, resume its last real step rather than skipping its pending action.
    const lastStepIndex = Math.max(0, scene.steps.length - 1);
    this.stepIndex = Math.max(0, Math.min(resumeStep, lastStepIndex));
    this.visualFresh = false;
    this.host.onWaiting(null);
    this.host.onChoices([]);
    this.host.onSceneChange(scene, this.scenes.indexOf(scene), this.scenes.length);
    // استئناف من منتصف المشهد (بعد تحديث الصفحة) لا يعيد الخطوات السابقة، فنستعيد لوحة المقارنة.
    for (const step of scene.steps.slice(0, this.stepIndex)) {
      if ('reference_output' in step) this.host.showReferenceOutput?.(step.reference_output);
    }
    void this.process(this.generation);
  }

  next(): void {
    const wait = this.waiting;
    if (!wait || wait.event !== 'next') return;
    this.resumeAfterSuccess(wait, this.generation);
  }

  notifyEdit(): void {
    this.dispatchEvent({ type: 'edit' });
  }

  notifyRun(result: ExecutionResult): void {
    this.dispatchEvent({ type: 'run', result });
  }

  notifyInputFinished(): void {
    this.dispatchEvent({ type: 'program_input_finished' });
  }

  choose(choiceId: string): void {
    const wait = this.waiting;
    if (wait?.event !== 'choice') return;
    const choice = this.choiceOptions.find((item) => item.id === choiceId);
    if (!choice) return;
    const generation = this.generation;
    if (!this.isCurrentWait(wait, generation)) return;
    if (choice.next) this.start(choice.next, true);
    else this.resumeAfterSuccess(wait, generation);
  }

  notifyPrediction(choiceId: string): void {
    this.dispatchEvent({ type: 'prediction', choice: choiceId });
  }

  notifyInterests(interests: string[]): void {
    this.dispatchEvent({ type: 'interests', choice: interests.join(',') });
  }

  notifyLine(line: number): void {
    this.dispatchEvent({ type: 'line', line });
  }

  notifyBugHunt(): void {
    this.dispatchEvent({ type: 'bug_hunt' });
  }

  cancelWait(): void {
    const wait = this.waiting;
    if (wait) this.resumeAfterSuccess(wait, this.generation);
  }

  skip(): void {
    if (!this.current || this.destroyed) return;
    this.clearTimers();
    this.revokeHint();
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
    this.revokeHint();
  }

  private async process(generation: number): Promise<void> {
    while (this.current && generation === this.generation && !this.destroyed) {
      const scene = this.current;
      const steps = scene.steps;
      if (this.stepIndex >= steps.length) {
        if (scene.next) {
          this.start(scene.next, true);
        } else {
          this.host.onWaiting(null);
        }
        return;
      }

      const step = steps[this.stepIndex];
      await this.prepareVisualSpeech(steps, this.stepIndex);
      if (generation !== this.generation || this.destroyed || this.current !== scene) return;
      this.host.onProgress(scene.id, this.stepIndex);
      if (generation !== this.generation || this.destroyed || this.current !== scene) return;
      this.stepIndex += 1;
      const shouldPause = await this.execute(step, generation);
      if (shouldPause || generation !== this.generation || this.destroyed) return;
    }
  }

  private async prepareVisualSpeech(steps: SceneStep[], stepIndex: number): Promise<void> {
    if (!this.host.prepareSay || !isVisualStep(steps[stepIndex])) return;
    let spokenIndex = stepIndex + 1;
    while (spokenIndex < steps.length && isVisualStep(steps[spokenIndex])) spokenIndex += 1;
    const spokenStep = steps[spokenIndex];
    if (!spokenStep) return;
    const text = spokenStepText(spokenStep);
    if (text) await this.host.prepareSay(text);
  }

  /** Returns true when the engine must wait for the student. */
  private async execute(step: SceneStep, generation: number): Promise<boolean> {
    if (generation !== this.generation || this.destroyed) return true;
    try {
      const visualStep = isVisualStep(step);
      const isSpokenStep = 'say' in step || 'give_task' in step || 'ask_choice' in step;
      if (visualStep) this.visualFresh = true;
      if (isSpokenStep && !this.visualFresh) {
        this.host.clearHighlights();
        this.host.spotlight(null);
      }
      if (isSpokenStep) this.visualFresh = false;
      if ('clear_highlights' in step || 'clear_spotlight' in step) this.visualFresh = false;
      if ('say' in step) await this.host.say(step.say, step.emotion);
      else if ('emotion' in step) this.host.setEmotion(step.emotion);
      else if ('spotlight' in step) this.host.spotlight(step.spotlight);
      else if ('clear_spotlight' in step) this.host.spotlight(null);
      else if ('highlight_range' in step) this.host.highlightRange(step.highlight_range);
      else if ('highlight_ranges' in step) this.host.highlightRanges?.(step.highlight_ranges.ranges, step.highlight_ranges.style);
      else if ('highlight_texts' in step) this.host.highlightTexts?.(step.highlight_texts.anchors);
      else if ('highlight_text' in step) {
        this.host.highlightText(step.highlight_text.anchor, step.highlight_text.line, step.highlight_text.style);
      } else if ('highlight_output' in step) {
        this.host.highlightOutput(step.highlight_output === true ? undefined : step.highlight_output);
      } else if ('clear_highlights' in step) this.host.clearHighlights();
      else if ('blur' in step) this.host.blur(step.blur.target, step.blur.range);
      else if ('unblur' in step) this.host.unblur(step.unblur.target);
      else if ('annotate' in step) this.host.annotate(step.annotate.range, step.annotate.label);
      else if ('set_code' in step) await this.host.setCode(step.set_code.code, step.set_code.mode, { keepOutput: step.set_code.keep_output });
      else if ('edit_range' in step) {
        const writing = this.host.editRange(step.edit_range.range, step.edit_range.new_text);
        if (writing) await writing;
      }
      else if ('insert_at' in step) {
        const writing = this.host.insertAt(step.insert_at.line, step.insert_at.text);
        if (writing) await writing;
      }
      else if ('insert_before' in step) {
        const writing = this.host.insertBefore?.(step.insert_before.anchor, step.insert_before.text);
        if (writing) await writing;
      }
      else if ('delete_range' in step) {
        const writing = this.host.deleteRange(step.delete_range.range);
        if (writing) await writing;
      }
      else if ('clear_code' in step) {
        const writing = this.host.clearCode();
        if (writing) await writing;
      }
      else if ('snapshot' in step) this.host.snapshot(step.snapshot.id);
      else if ('restore_code' in step) {
        const writing = this.host.restoreCode(step.restore_code.snapshot_id);
        if (writing) await writing;
      }
      else if ('set_editable' in step) this.host.setEditable(step.set_editable);
      else if ('lock_ranges' in step) this.host.lockRanges(step.lock_ranges.ranges);
      else if ('unlock_ranges' in step) this.host.unlockRanges();
      else if ('run' in step) await this.host.run(step.run.auto_input);
      else if ('teacher_demo' in step) await this.host.teacherDemo?.(step.teacher_demo.code);
      else if ('reference_output' in step) this.host.showReferenceOutput?.(step.reference_output);
      else if ('wait_for' in step) {
        this.beginWaiting(step.wait_for, generation);
        return true;
      } else if ('give_task' in step) {
        await this.host.say(step.give_task.text, 'encouraging');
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
        await this.host.say(step.ask_choice.question, 'thinking');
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
        if (!this.canOpenInteraction()) return false;
        this.host.predictOutput?.(step.predict_output.concept, step.predict_output.distractors);
        if (generation !== this.generation || this.destroyed) return true;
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
        if (!this.host.quickCheck || !this.canOpenInteraction()) {
          this.choiceOptions = [];
          this.host.onChoices([]);
          return false;
        }
        const options = this.host.quickCheck(step.quick_check.question_id);
        if (generation !== this.generation || this.destroyed) return true;
        this.choiceOptions = options;
        // The QuickCheckOverlay renders the prompt together with these options and
        // calls choose() on answer, so we must not also surface them as bare
        // coach choices (that would hide the question and show only buttons).
        this.host.onChoices([]);
        if (generation !== this.generation || this.destroyed) return true;
        if (!options.length) return false;
        this.beginWaiting({ event: 'choice' }, generation);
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
      if (generation === this.generation && !this.destroyed) {
        this.host.onError('حدث عارض بسيط. تخطّيته لنكمل معاً.');
      }
    }
    return generation !== this.generation || this.destroyed;
  }

  private canOpenInteraction(): boolean {
    if (this.host.isTeacherReading?.()) return false;
    const context = this.host.getContext();
    const result = context.result;
    const hasUnresolvedError = Boolean(
      context.errorId
      || context.mistakeId
      || result?.error
      || result?.ok === false
      || result?.diagnostics?.some((diagnostic) => diagnostic.severity === 'error'),
    );
    return !hasUnresolvedError;
  }

  private beginWaiting(wait: WaitSpec, generation: number): void {
    if (generation !== this.generation || this.destroyed) return;
    this.clearTimers();
    this.revokeHint();
    this.waiting = wait;
    this.host.onWaiting(wait);
    if (!this.isCurrentWait(wait, generation)) return;

    if (wait.event === 'time') {
      const timer = setTimeout(() => {
        if (this.eventTimer === timer) this.eventTimer = undefined;
        void this.handleEvent({ type: 'time' }, wait, generation);
      }, Math.max(0, (wait.time_sec ?? 1) * 1000));
      this.eventTimer = timer;
    }
    if (wait.hint_after_sec || wait.hints?.length) {
      // Keep the existing buffer; reading state below provides the actual guard.
      const delay = Math.max(10, (wait.hint_after_sec ?? 40)) * 1000 + 2000;
      this.scheduleHint(wait, generation, delay);
    }
  }

  private scheduleHint(wait: WaitSpec, generation: number, delay: number): void {
    if (!this.isCurrentWait(wait, generation)) return;
    const timer = setTimeout(() => {
      if (this.hintTimer === timer) this.hintTimer = undefined;
      if (!this.isCurrentWait(wait, generation)) return;

      const reading = this.host.isTeacherReading?.() ?? false;
      if (!this.isCurrentWait(wait, generation)) return;
      if (reading) {
        this.scheduleHint(wait, generation, HINT_READING_POLL_MS);
        return;
      }

      if (!this.host.onHintAvailable) return;
      const hint = wait.hints?.[0] ?? 'خذ وقتك. جرّب خطوة صغيرة ثم اضغط تشغيل.';
      this.hintPublished = true;
      this.host.onHintAvailable(hint, 0);
    }, delay);
    this.hintTimer = timer;
  }

  private dispatchEvent(event: EngineEvent): void {
    const wait = this.waiting;
    if (!wait || wait.event !== event.type || this.destroyed) return;
    void this.handleEvent(event, wait, this.generation);
  }

  private async handleEvent(event: EngineEvent, wait: WaitSpec, generation: number): Promise<void> {
    if (!this.isCurrentWait(wait, generation) || wait.event !== event.type) return;
    const context = this.host.getContext(event.result);
    if (!this.isCurrentWait(wait, generation)) return;
    const passed = wait.correct_line !== undefined
      ? event.line === wait.correct_line
      : wait.check
        ? evaluateCheck(wait.check, context)
        : true;

    if (passed) {
      const levelDestination = wait.on_level_change?.[this.host.getLearningLevel?.() ?? 'steady'];
      if (!this.isCurrentWait(wait, generation)) return;
      if (levelDestination) this.start(levelDestination, true);
      else if (wait.on_success) this.start(wait.on_success, true);
      else this.resumeAfterSuccess(wait, generation);
      return;
    }

    if (!this.isCurrentWait(wait, generation)) return;
    const errorDestination = context.errorId ? wait.on_error?.[context.errorId] : undefined;
    const mistakeDestination = context.mistakeId ? wait.on_wrong_output?.[context.mistakeId] : undefined;
    if (errorDestination || mistakeDestination) {
      this.start((errorDestination ?? mistakeDestination)!, true);
      return;
    }
    if (wait.on_fail && wait.on_fail !== this.current?.id) {
      this.start(wait.on_fail, true);
    }
    // The host owns result-specific feedback. A failed run must not replace it
    // with a static wait hint; hints remain available only on an explicit request.
  }

  private resumeAfterSuccess(wait: WaitSpec, generation: number): void {
    if (!this.isCurrentWait(wait, generation)) return;
    this.clearTimers();
    this.waiting = null;
    this.choiceOptions = [];
    this.revokeHint();
    this.host.onWaiting(null);
    this.host.onChoices([]);
    void this.process(generation);
  }

  private isCurrentWait(wait: WaitSpec, generation: number): boolean {
    return !this.destroyed && generation === this.generation && this.waiting === wait;
  }

  private revokeHint(): void {
    if (!this.hintPublished) return;
    this.hintPublished = false;
    this.host.onHintAvailable?.('', 0);
  }

  private clearTimers(): void {
    if (this.hintTimer !== undefined) clearTimeout(this.hintTimer);
    if (this.eventTimer !== undefined) clearTimeout(this.eventTimer);
    this.hintTimer = undefined;
    this.eventTimer = undefined;
  }
}
