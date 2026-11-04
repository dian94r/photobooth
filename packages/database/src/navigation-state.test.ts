import { afterEach, describe, expect, it } from 'vitest';
import { hasBlockingData, shouldStartNavigation, useNavigationStore } from '../../../apps/web/stores/useNavigationStore';

afterEach(() => useNavigationStore.getState().reset());

describe('navigation lifecycle and race protection', () => {
  it('allows returning to the current route to interrupt another destination but ignores idle repeat clicks', () => {
    expect(shouldStartNavigation('/dashboard', '/dashboard', null)).toBe(false);
    expect(shouldStartNavigation('/dashboard', '/dashboard', '/dashboard/orders')).toBe(true);
    expect(shouldStartNavigation('/dashboard', '/dashboard', '/dashboard')).toBe(false);
  });
  it('does not let completion of an interrupted request finish the newest destination', () => {
    const first = useNavigationStore.getState().begin('/dashboard/events');
    const latest = useNavigationStore.getState().begin('/dashboard/orders');
    useNavigationStore.getState().finish(first, 'success');
    expect(useNavigationStore.getState()).toMatchObject({ routePending: true, target: '/dashboard/orders', phase: 'pending' });
    useNavigationStore.getState().finish(latest, 'success');
    expect(useNavigationStore.getState()).toMatchObject({ routePending: false, target: null, phase: 'success' });
  });

  it.each(['error', 'cancelled'] as const)('clears pending state on %s', phase => {
    const id = useNavigationStore.getState().begin('/dashboard/sessions');
    useNavigationStore.getState().finish(id, phase);
    expect(useNavigationStore.getState()).toMatchObject({ phase, routePending: false, target: null });
  });

  it('keeps route and data loading independent after a route commits', () => {
    const state = useNavigationStore.getState();
    const id = state.begin('/dashboard/sessions');
    state.setTask('sessions', { pathname: '/dashboard/sessions', loading: true, error: false, hasData: false });
    state.finish(id, 'success');
    expect(useNavigationStore.getState().routePending).toBe(false);
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/sessions')).toBe(true);
    state.setTask('sessions', { pathname: '/dashboard/sessions', loading: false, error: false, hasData: true });
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/sessions')).toBe(false);
  });

  it('does not hide usable cached content during refresh or unrelated page work', () => {
    const state = useNavigationStore.getState();
    state.setTask('cached', { pathname: '/dashboard/orders', loading: true, error: false, hasData: true });
    state.setTask('other', { pathname: '/dashboard/events', loading: true, error: false, hasData: false });
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/orders')).toBe(false);
  });

  it('stops data loading on failure and recovers on retry without erasing the error prematurely', () => {
    const state = useNavigationStore.getState();
    state.setTask('request', { pathname: '/dashboard/events', loading: false, error: true, hasData: false });
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/events')).toBe(false);
    expect(useNavigationStore.getState().tasks.request.error).toBe(true);
    state.setTask('request', { pathname: '/dashboard/events', loading: true, error: false, hasData: false });
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/events')).toBe(true);
    state.setTask('request', { pathname: '/dashboard/events', loading: false, error: false, hasData: true });
    expect(hasBlockingData(useNavigationStore.getState().tasks, '/dashboard/events')).toBe(false);
  });

  it('cleans up unmounted tasks and prevents old completion from changing a new mounted provider', () => {
    const state = useNavigationStore.getState();
    const old = state.begin('/dashboard/events');
    state.setTask('unmounted', { pathname: '/dashboard/events', loading: true, error: false, hasData: false });
    state.removeTask('unmounted');
    expect(useNavigationStore.getState().tasks).toEqual({});
    state.reset();
    const next = useNavigationStore.getState().begin('/dashboard/orders');
    state.finish(old, 'cancelled');
    expect(useNavigationStore.getState()).toMatchObject({ generation: next, target: '/dashboard/orders', routePending: true });
  });
});
