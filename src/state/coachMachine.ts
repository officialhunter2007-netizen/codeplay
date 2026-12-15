export type CoachStatus =
  | 'idle'
  | 'thinking'
  | 'speaking'
  | 'awaiting_next'
  | 'awaiting_task'
  | 'interacting'
  | 'error';

export interface CoachMachineState {
  status: CoachStatus;
}

export type CoachMachineEvent =
  | { type: 'connection_error' }
  | { type: 'response_started' }
  | { type: 'reveal_started' }
  | { type: 'reveal_finished' }
  | { type: 'interaction_opened' }
  | { type: 'interaction_closed' }
  | { type: 'waiting_next' }
  | { type: 'waiting_task' }
  | { type: 'idle' };

const allowed: Record<CoachStatus, CoachStatus[]> = {
  idle: ['thinking', 'speaking', 'awaiting_next', 'awaiting_task', 'interacting', 'error'],
  thinking: ['thinking', 'speaking', 'awaiting_next', 'awaiting_task', 'interacting', 'idle', 'error'],
  speaking: ['thinking', 'awaiting_next', 'awaiting_task', 'interacting', 'idle', 'error'],
  awaiting_next: ['thinking', 'speaking', 'awaiting_task', 'interacting', 'idle', 'error'],
  awaiting_task: ['thinking', 'speaking', 'interacting', 'awaiting_next', 'idle', 'error'],
  interacting: ['thinking', 'speaking', 'awaiting_task', 'awaiting_next', 'idle', 'error'],
  error: ['thinking', 'idle', 'speaking', 'awaiting_next', 'awaiting_task'],
};

export function coachEventTarget(event: CoachMachineEvent): CoachStatus | null {
  if (event.type === 'connection_error') return 'error';
  if (event.type === 'response_started') return 'thinking';
  if (event.type === 'reveal_started') return 'speaking';
  if (event.type === 'interaction_opened') return 'interacting';
  if (event.type === 'interaction_closed') return 'awaiting_task';
  if (event.type === 'waiting_next') return 'awaiting_next';
  if (event.type === 'waiting_task') return 'awaiting_task';
  if (event.type === 'reveal_finished' || event.type === 'idle') return 'idle';
  return null;
}

export function coachMachineReducer(state: CoachMachineState, event: CoachMachineEvent): CoachMachineState {
  if (event.type === 'reveal_finished') return { status: state.status === 'speaking' ? 'idle' : state.status };
  const target = coachEventTarget(event);
  if (!target || target === state.status) return state;
  if (!allowed[state.status].includes(target) && target !== 'error') {
    if (import.meta.env.DEV) console.warn(`[coach] ignored ${event.type} while ${state.status}`);
    return state;
  }
  return { status: target };
}

export const coachStatusLabel: Record<CoachStatus, string> = {
  idle: 'جاهز',
  thinking: 'يفكّر',
  speaking: 'يتحدث',
  awaiting_next: 'ينتظرك',
  awaiting_task: 'ينتظرك',
  interacting: 'ينتظرك',
  error: 'تعذّر الاتصال',
};
