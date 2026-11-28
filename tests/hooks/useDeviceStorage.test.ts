import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARTECH_STORAGE_PREFIX, useDeviceStorage } from '../../src/hooks/useDeviceStorage';

interface TestValue {
  value: string;
}

function isTestValue(value: unknown): value is TestValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    typeof value.value === 'string'
  );
}

function makeHook(mode: 'local' | 'session' = 'local', key = 'profile') {
  return renderHook(() =>
    useDeviceStorage<TestValue>({
      key,
      mode,
      validate: isTestValue,
    }),
  );
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('useDeviceStorage', () => {
  it('persists and reads values using localStorage', () => {
    const { result } = makeHook('local');
    let writeResult: ReturnType<typeof result.current.write>;
    let readResult: ReturnType<typeof result.current.read>;

    act(() => {
      writeResult = result.current.write({ value: 'local-value' });
      readResult = result.current.read();
    });

    expect(writeResult!.ok).toBe(true);
    expect(readResult!).toEqual({ ok: true, value: { value: 'local-value' } });
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBe(
      '{"value":"local-value"}',
    );
    expect(sessionStorage.length).toBe(0);
  });

  it('persists and reads values using sessionStorage', () => {
    const { result } = makeHook('session');
    let readResult: ReturnType<typeof result.current.read>;

    act(() => {
      result.current.write({ value: 'session-value' });
      readResult = result.current.read();
    });

    expect(readResult!).toEqual({ ok: true, value: { value: 'session-value' } });
    expect(sessionStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBe(
      '{"value":"session-value"}',
    );
    expect(localStorage.length).toBe(0);
  });

  it('returns undefined for missing data', () => {
    const { result } = makeHook();
    let readResult: ReturnType<typeof result.current.read>;

    act(() => {
      readResult = result.current.read();
    });

    expect(readResult!).toEqual({ ok: true, value: undefined });
  });

  it('reports corrupted JSON and blocks writes until the value is removed', () => {
    localStorage.setItem(`${ARTECH_STORAGE_PREFIX}profile`, '{broken');
    const { result } = makeHook();
    let readResult: ReturnType<typeof result.current.read>;
    let writeResult: ReturnType<typeof result.current.write>;

    act(() => {
      readResult = result.current.read();
      writeResult = result.current.write({ value: 'replacement' });
    });

    expect(readResult!).toMatchObject({ ok: false, error: 'Stored value contains invalid JSON.' });
    expect(writeResult!.ok).toBe(false);
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBe('{broken');
  });

  it('rejects valid JSON that does not match the caller-provided type guard', () => {
    localStorage.setItem(`${ARTECH_STORAGE_PREFIX}profile`, '{"value":42}');
    const { result } = makeHook();
    let readResult: ReturnType<typeof result.current.read>;

    act(() => {
      readResult = result.current.read();
    });

    expect(readResult!).toEqual({
      ok: false,
      error: 'Stored value does not match the expected data shape.',
    });
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBe('{"value":42}');
  });

  it('removes only the requested ARTech key', () => {
    localStorage.setItem(`${ARTECH_STORAGE_PREFIX}profile`, '{"value":"saved"}');
    localStorage.setItem('another-app:profile', '{"value":"keep"}');
    const { result } = makeHook();
    let removeResult: ReturnType<typeof result.current.remove>;

    act(() => {
      removeResult = result.current.remove();
    });

    expect(removeResult!.ok).toBe(true);
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBeNull();
    expect(localStorage.getItem('another-app:profile')).toBe('{"value":"keep"}');
  });

  it('clears only ARTech-owned keys from the selected storage', () => {
    localStorage.setItem(`${ARTECH_STORAGE_PREFIX}profile`, '{"value":"saved"}');
    localStorage.setItem(`${ARTECH_STORAGE_PREFIX}consent`, '{"value":"saved"}');
    localStorage.setItem('another-app:profile', '{"value":"keep"}');
    sessionStorage.setItem(`${ARTECH_STORAGE_PREFIX}session`, '{"value":"keep"}');
    const { result } = makeHook();
    let clearResult: ReturnType<typeof result.current.clear>;

    act(() => {
      clearResult = result.current.clear();
    });

    expect(clearResult!.ok).toBe(true);
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}profile`)).toBeNull();
    expect(localStorage.getItem(`${ARTECH_STORAGE_PREFIX}consent`)).toBeNull();
    expect(localStorage.getItem('another-app:profile')).toBe('{"value":"keep"}');
    expect(sessionStorage.getItem(`${ARTECH_STORAGE_PREFIX}session`)).toBe('{"value":"keep"}');
  });

  it('reports storage access errors without crashing or overwriting data', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { result } = makeHook();
    let readResult: ReturnType<typeof result.current.read>;
    let writeResult: ReturnType<typeof result.current.write>;

    act(() => {
      readResult = result.current.read();
      writeResult = result.current.write({ value: 'new-value' });
    });

    expect(readResult!.ok).toBe(false);
    expect(writeResult!.ok).toBe(false);
    expect(setItem).not.toHaveBeenCalled();
    expect(result.current.error).toContain('read error');
    getItem.mockRestore();
  });

  it('reads persisted values after the hook is remounted', () => {
    const first = makeHook();
    act(() => {
      first.result.current.write({ value: 'remounted-value' });
    });
    first.unmount();

    const second = makeHook();
    let readResult: ReturnType<typeof second.result.current.read>;
    act(() => {
      readResult = second.result.current.read();
    });

    expect(readResult!).toEqual({ ok: true, value: { value: 'remounted-value' } });
  });
});
