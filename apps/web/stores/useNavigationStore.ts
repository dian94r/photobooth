import { create } from 'zustand';

export type NavigationPhase = 'idle' | 'pending' | 'success' | 'error' | 'cancelled';
type DataTask = { pathname: string; loading: boolean; error: boolean; hasData: boolean };
type NavigationState = {
  generation: number;
  target: string | null;
  routePending: boolean;
  phase: NavigationPhase;
  tasks: Record<string, DataTask>;
  begin: (target: string) => number;
  finish: (generation: number, phase: Exclude<NavigationPhase, 'idle' | 'pending'>) => void;
  setTask: (id: string, task: DataTask) => void;
  removeTask: (id: string) => void;
  reset: () => void;
};

export const useNavigationStore = create<NavigationState>((set, get) => ({
  generation: 0, target: null, routePending: false, phase: 'idle', tasks: {},
  begin: target => {
    const generation = get().generation + 1;
    set({ generation, target, routePending: true, phase: 'pending' });
    return generation;
  },
  finish: (generation, phase) => {
    if (generation !== get().generation) return;
    set({ routePending: false, target: null, phase });
  },
  setTask: (id, task) => set(state => {
    const previous = state.tasks[id];
    if (previous && Object.keys(task).every(key => previous[key as keyof DataTask] === task[key as keyof DataTask])) return state;
    return { tasks: { ...state.tasks, [id]: task } };
  }),
  removeTask: id => set(state => {
    if (!state.tasks[id]) return state;
    const tasks = { ...state.tasks }; delete tasks[id];
    return { tasks };
  }),
  reset: () => set({ routePending: false, target: null, phase: 'idle', tasks: {} }),
}));

export const hasBlockingData = (tasks: Record<string, DataTask>, pathname: string) =>
  Object.values(tasks).some(task => task.pathname === pathname && task.loading && !task.hasData);

export const shouldStartNavigation = (current: string, destination: string, pending: string | null) =>
  current !== destination || (pending !== null && pending !== destination);
