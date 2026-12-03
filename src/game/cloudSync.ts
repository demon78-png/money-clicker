import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import { buildEmpireSavePayload } from './cloudSyncPayload';
import type { GameState } from './types';

export interface FetchedCloudEmpire {
  exists: boolean;
  gameState: unknown | null;
  updatedAtMs: number | null;
}

export async function signInWithGoogleCloud(): Promise<void> {
  await signInWithPopup(auth, googleProvider);
}

export async function signOutFromCloud(): Promise<void> {
  await signOut(auth);
}

export async function fetchCloudEmpire(uid: string): Promise<FetchedCloudEmpire> {
  const path = `empires/${uid}`;
  const ref = doc(db, 'empires', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { exists: false, gameState: null, updatedAtMs: null };
    }
    const data = snap.data();
    const updatedAtRaw = data?.updatedAt;
    const updatedAtMs =
      updatedAtRaw instanceof Timestamp
        ? updatedAtRaw.toMillis()
        : typeof updatedAtRaw === 'number'
        ? updatedAtRaw
        : null;

    return {
      exists: true,
      gameState: data?.gameState ?? null,
      updatedAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudEmpire(
  uid: string,
  state: GameState,
  docKnownExists: boolean,
  now = Date.now()
): Promise<{ ok: true; created: boolean }> {
  const path = `empires/${uid}`;
  const ref = doc(db, 'empires', uid);
  const payload = buildEmpireSavePayload(uid, state, now);

  if (docKnownExists) {
    try {
      await updateDoc(ref, {
        saveVersion: payload.saveVersion,
        money: payload.money,
        prestigePoints: payload.prestigePoints,
        empireLevel: payload.empireLevel,
        netWorth: payload.netWorth,
        playTimeSeconds: payload.playTimeSeconds,
        gameState: payload.gameState,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, created: false };
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === 'not-found') {
        try {
          await setDoc(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return { ok: true, created: true };
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, created: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudEmpire(uid: string): Promise<void> {
  const path = `empires/${uid}`;
  const ref = doc(db, 'empires', uid);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
