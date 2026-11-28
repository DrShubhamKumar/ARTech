import { useCallback, useRef, useState } from 'react';
import type { ProfileStorageMode } from '../types/artech';

export const ARTECH_STORAGE_PREFIX = 'artech:';

export type DeviceStorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

interface UseDeviceStorageOptions<T> {
  key: string;
  mode: ProfileStorageMode;
  validate: (value: unknown) => value is T;
}

interface DeviceStorage<T> {
  read: () => DeviceStorageResult<T | undefined>;
  write: (value: T) => DeviceStorageResult<void>;
  remove: () => DeviceStorageResult<void>;
  clear: () => DeviceStorageResult<void>;
  error: string | null;
}

function getStorage(mode: ProfileStorageMode): Storage {
  if (typeof window === 'undefined') {
    throw new Error('Browser storage is unavailable outside a browser.');
  }
  return mode === 'local' ? window.localStorage : window.sessionStorage;
}

function failure<T>(error: string): DeviceStorageResult<T> {
  return { ok: false, error };
}

function success<T>(value: T): DeviceStorageResult<T> {
  return { ok: true, value };
}

function toStorageKey(key: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(key)) {
    throw new Error('Storage key must contain only letters, numbers, dots, underscores or hyphens.');
  }
  return `${ARTECH_STORAGE_PREFIX}${key}`;
}

export function useDeviceStorage<T>({
  key,
  mode,
  validate,
}: UseDeviceStorageOptions<T>): DeviceStorage<T> {
  const [error, setError] = useState<string | null>(null);
  const readFailed = useRef(false);

  const read = useCallback((): DeviceStorageResult<T | undefined> => {
    let storageKey: string;
    try {
      storageKey = toStorageKey(key);
      const rawValue = getStorage(mode).getItem(storageKey);
      if (rawValue === null) {
        readFailed.current = false;
        setError(null);
        return success(undefined);
      }

      const parsed: unknown = JSON.parse(rawValue);
      if (!validate(parsed)) {
        readFailed.current = true;
        const message = 'Stored value does not match the expected data shape.';
        setError(message);
        return failure(message);
      }

      readFailed.current = false;
      setError(null);
      return success(parsed);
    } catch (cause) {
      readFailed.current = true;
      const message =
        cause instanceof SyntaxError
          ? 'Stored value contains invalid JSON.'
          : cause instanceof Error && cause.message.startsWith('Storage key')
            ? cause.message
            : 'Browser storage could not be read.';
      setError(message);
      return failure(message);
    }
  }, [key, mode, validate]);

  const write = useCallback(
    (value: T): DeviceStorageResult<void> => {
      if (readFailed.current) {
        const message = 'Write blocked after a read error. Remove or clear the stored value first.';
        setError(message);
        return failure(message);
      }

      try {
        const storageKey = toStorageKey(key);
        if (!validate(value)) {
          const message = 'Value does not match the expected data shape.';
          setError(message);
          return failure(message);
        }
        getStorage(mode).setItem(storageKey, JSON.stringify(value));
        setError(null);
        return success(undefined);
      } catch (cause) {
        const message =
          cause instanceof Error && cause.message.startsWith('Storage key')
            ? cause.message
            : 'Browser storage could not be written.';
        setError(message);
        return failure(message);
      }
    },
    [key, mode, validate],
  );

  const remove = useCallback((): DeviceStorageResult<void> => {
    try {
      getStorage(mode).removeItem(toStorageKey(key));
      readFailed.current = false;
      setError(null);
      return success(undefined);
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message.startsWith('Storage key')
          ? cause.message
          : 'Browser storage could not remove the value.';
      setError(message);
      return failure(message);
    }
  }, [key, mode]);

  const clear = useCallback((): DeviceStorageResult<void> => {
    try {
      const storage = getStorage(mode);
      const ownedKeys: string[] = [];
      for (let index = 0; index < storage.length; index++) {
        const storedKey = storage.key(index);
        if (storedKey?.startsWith(ARTECH_STORAGE_PREFIX)) {
          ownedKeys.push(storedKey);
        }
      }
      for (const ownedKey of ownedKeys) storage.removeItem(ownedKey);
      readFailed.current = false;
      setError(null);
      return success(undefined);
    } catch {
      const message = 'Browser storage could not be cleared.';
      setError(message);
      return failure(message);
    }
  }, [mode]);

  return { read, write, remove, clear, error };
}
