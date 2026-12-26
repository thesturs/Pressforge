import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleDriveProvider,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { StudioDefaultStack, WordPressThemeBlueprint } from '../types/theme';
import { DEFAULT_THEME_BLUEPRINT } from '../utils/themePresets';
import { normalizeBlueprint, sanitizeStudioDefaultStack } from '../utils/sanitizers';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface CloudAuthContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  driveAccessToken: string | null;
  driveUserEmail: string | null;
  isConnectingDrive: boolean;
  driveAuthError: string | null;
  cloudThemes: WordPressThemeBlueprint[];
  cloudDefaultStack: StudioDefaultStack | null;
  cloudSyncStatus: CloudSyncStatus;
  signInWithGoogle: () => Promise<void>;
  connectGoogleDrive: () => Promise<string | null>;
  clearDriveToken: () => void;
  signOutUser: () => Promise<void>;
  saveThemeToCloud: (theme: WordPressThemeBlueprint) => Promise<void>;
  deleteThemeFromCloud: (themeId: string) => Promise<void>;
  saveDefaultStackToCloud: (stack: StudioDefaultStack) => Promise<void>;
  deleteDefaultStackFromCloud: () => Promise<void>;
  importLocalThemesToCloud: (themes: WordPressThemeBlueprint[]) => Promise<number>;
  clearAuthError: () => void;
}

const CloudAuthContext = createContext<CloudAuthContextValue | null>(null);

function sanitizeDocId(rawId: string): string {
  const cleaned = (rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return cleaned || `theme-${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildSavedThemePayload(
  uid: string,
  theme: WordPressThemeBlueprint,
  isCreate: boolean,
): Record<string, unknown> {
  const safeId = sanitizeDocId(theme.id);
  const normalized = normalizeBlueprint({ ...theme, id: safeId }, DEFAULT_THEME_BLUEPRINT);
  const cleanBlueprint = stripUndefinedDeep(normalized);

  const basePayload: Record<string, unknown> = {
    themeName: normalized.themeName.slice(0, 64),
    slug: normalized.slug.slice(0, 48),
    version: normalized.version.slice(0, 16),
    author: normalized.author.slice(0, 64),
    layoutStyle: normalized.layoutStyle,
    blueprint: cleanBlueprint,
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      id: safeId,
      ownerId: uid,
      ...basePayload,
      createdAt: serverTimestamp(),
    };
  }

  return basePayload;
}

function buildDefaultStackPayload(
  uid: string,
  stack: StudioDefaultStack,
  isCreate: boolean,
): Record<string, unknown> {
  const cleanStack = stripUndefinedDeep(sanitizeStudioDefaultStack(stack, DEFAULT_THEME_BLUEPRINT));
  const label = cleanStack.label.slice(0, 64) || 'My Default Stack';
  const basePayload: Record<string, unknown> = {
    label,
    stack: cleanStack,
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      id: 'defaultStack',
      ownerId: uid,
      ...basePayload,
      createdAt: serverTimestamp(),
    };
  }

  return basePayload;
}

export function CloudAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  // Google Drive OAuth access token is strictly cached in memory (never localStorage/sessionStorage).
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState<boolean>(false);
  const [driveAuthError, setDriveAuthError] = useState<string | null>(null);
  const [cloudThemes, setCloudThemes] = useState<WordPressThemeBlueprint[]>([]);
  const [cloudDefaultStack, setCloudDefaultStack] = useState<StudioDefaultStack | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const profileReadyRef = useRef<string | null>(null);

  if (firestoreError) {
    throw firestoreError;
  }

  const ensureUserProfile = useCallback(async (activeUser: User) => {
    if (!activeUser.uid || !activeUser.emailVerified) return;
    if (profileReadyRef.current === activeUser.uid) return;

    const profilePath = `users/${activeUser.uid}`;
    const profileRef = doc(db, 'users', activeUser.uid);

    try {
      const snap = await getDoc(profileRef);
      const displayName = (activeUser.displayName || activeUser.email?.split('@')[0] || 'Creator')
        .trim()
        .slice(0, 80);
      const email = (activeUser.email || '').trim().slice(0, 254);

      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid: activeUser.uid,
          displayName,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingName = snap.data()?.displayName;
        if (typeof existingName === 'string' && existingName !== displayName && displayName.length > 0) {
          await updateDoc(profileRef, {
            displayName,
            updatedAt: serverTimestamp(),
          });
        }
      }
      profileReadyRef.current = activeUser.uid;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, profilePath);
      } catch (wrapped) {
        setCloudSyncStatus('error');
        setAuthError(
          'Unable to initialize your cloud profile right now. Your themes remain saved locally.',
        );
        console.error(wrapped);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        profileReadyRef.current = null;
        setDriveAccessToken(null);
        setDriveUserEmail(null);
        setDriveAuthError(null);
        setCloudThemes([]);
        setCloudDefaultStack(null);
        setCloudSyncStatus('idle');
      } else if (nextUser.emailVerified) {
        void ensureUserProfile(nextUser);
      }
    });
    return unsubscribe;
  }, [ensureUserProfile]);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !user?.emailVerified) return;

    const themesPath = `users/${uid}/themes`;
    const themesQuery = query(
      collection(db, 'users', uid, 'themes'),
      where('ownerId', '==', uid),
      limit(50),
    );

    setCloudSyncStatus('syncing');

    const unsubscribe = onSnapshot(
      themesQuery,
      (snapshot) => {
        const items: Array<{ bp: WordPressThemeBlueprint; sortMs: number }> = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data?.blueprint && typeof data.blueprint === 'object') {
            const normalized = normalizeBlueprint(
              { ...(data.blueprint as Partial<WordPressThemeBlueprint>), id: docSnap.id },
              DEFAULT_THEME_BLUEPRINT,
            );
            const ts = data.updatedAt?.toMillis?.() ?? Date.parse(normalized.updatedAt) ?? 0;
            items.push({ bp: normalized, sortMs: Number.isFinite(ts) ? ts : 0 });
          }
        });
        items.sort((a, b) => b.sortMs - a.sortMs);
        setCloudThemes(items.map((entry) => entry.bp));
        setCloudSyncStatus('synced');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, themesPath);
        } catch (wrapped) {
          setCloudSyncStatus('error');
          if (wrapped instanceof Error) {
            setFirestoreError(wrapped);
          }
        }
      },
    );

    return unsubscribe;
  }, [authReady, user?.uid, user?.emailVerified]);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !user?.emailVerified) return;

    const stackPath = `users/${uid}/preferences/defaultStack`;
    const stackRef = doc(db, 'users', uid, 'preferences', 'defaultStack');

    const unsubscribe = onSnapshot(
      stackRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          setCloudDefaultStack(null);
          return;
        }
        const data = docSnap.data();
        if (data?.stack && typeof data.stack === 'object') {
          setCloudDefaultStack(
            sanitizeStudioDefaultStack(
              data.stack as Partial<StudioDefaultStack>,
              DEFAULT_THEME_BLUEPRINT,
            ),
          );
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, stackPath);
        } catch (wrapped) {
          console.error(wrapped);
        }
      },
    );

    return unsubscribe;
  }, [authReady, user?.uid, user?.emailVerified]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user && !result.user.emailVerified) {
        setAuthError('Please use a verified Google email account to enable cloud sync.');
      }
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User dismissed popup cleanly
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setAuthError('Could not complete Google sign-in right now. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const clearDriveToken = useCallback(() => {
    setDriveAccessToken(null);
    setDriveUserEmail(null);
    setDriveAuthError(null);
  }, []);

  const connectGoogleDrive = useCallback(async (): Promise<string | null> => {
    setDriveAuthError(null);
    setIsConnectingDrive(true);
    try {
      const result = await signInWithPopup(auth, googleDriveProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken ?? null;
      if (!accessToken) {
        setDriveAuthError('Google did not return a Drive access token. Please try again and allow Drive access.');
        return null;
      }
      setDriveAccessToken(accessToken);
      setDriveUserEmail(result.user?.email ?? null);
      if (result.user && !result.user.emailVerified) {
        setAuthError('Please use a verified Google email account to enable cloud sync.');
      }
      return accessToken;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setDriveAuthError('Google sign-in was cancelled. Click Sign in with Google when ready.');
      } else if (code === 'auth/popup-blocked') {
        setDriveAuthError('Sign-in popup was blocked by your browser. Allow popups and try again.');
      } else {
        setDriveAuthError('Could not connect Google Drive right now. Please try again.');
      }
      return null;
    } finally {
      setIsConnectingDrive(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setDriveAccessToken(null);
    setDriveUserEmail(null);
    setDriveAuthError(null);
    try {
      await firebaseSignOut(auth);
    } catch {
      setAuthError('Could not sign out cleanly. Please try again.');
    }
  }, []);

  const saveThemeToCloud = useCallback(
    async (theme: WordPressThemeBlueprint) => {
      const activeUser = auth.currentUser;
      if (!activeUser?.uid || !activeUser.emailVerified) return;

      const safeId = sanitizeDocId(theme.id);
      const docPath = `users/${activeUser.uid}/themes/${safeId}`;
      const profileRef = doc(db, 'users', activeUser.uid);
      const themeRef = doc(db, 'users', activeUser.uid, 'themes', safeId);

      setCloudSyncStatus('syncing');
      let currentOp: OperationType = OperationType.GET;
      try {
        // Ensure parent user profile exists before theme create/update satisfies hasParentProfileAfter
        let needsProfileCreate = false;
        if (profileReadyRef.current !== activeUser.uid) {
          const profileSnap = await getDoc(profileRef);
          needsProfileCreate = !profileSnap.exists();
        }

        const existingSnap = await getDoc(themeRef);
        const isExisting = existingSnap.exists();
        currentOp = isExisting ? OperationType.UPDATE : OperationType.CREATE;

        if (needsProfileCreate) {
          const batch = writeBatch(db);
          const displayName = (
            activeUser.displayName ||
            activeUser.email?.split('@')[0] ||
            'Creator'
          )
            .trim()
            .slice(0, 80);
          batch.set(profileRef, {
            uid: activeUser.uid,
            displayName,
            email: (activeUser.email || '').trim().slice(0, 254),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (isExisting) {
            batch.update(themeRef, buildSavedThemePayload(activeUser.uid, theme, false));
          } else {
            batch.set(themeRef, buildSavedThemePayload(activeUser.uid, theme, true));
          }
          await batch.commit();
          profileReadyRef.current = activeUser.uid;
        } else if (isExisting) {
          await updateDoc(themeRef, buildSavedThemePayload(activeUser.uid, theme, false));
          profileReadyRef.current = activeUser.uid;
        } else {
          await setDoc(themeRef, buildSavedThemePayload(activeUser.uid, theme, true));
          profileReadyRef.current = activeUser.uid;
        }

        setCloudSyncStatus('synced');
      } catch (error) {
        setCloudSyncStatus('error');
        handleFirestoreError(error, currentOp, docPath);
      }
    },
    [],
  );

  const deleteThemeFromCloud = useCallback(async (themeId: string) => {
    const activeUser = auth.currentUser;
    if (!activeUser?.uid || !activeUser.emailVerified) return;

    const safeId = sanitizeDocId(themeId);
    const docPath = `users/${activeUser.uid}/themes/${safeId}`;
    const themeRef = doc(db, 'users', activeUser.uid, 'themes', safeId);

    setCloudSyncStatus('syncing');
    try {
      await deleteDoc(themeRef);
      setCloudSyncStatus('synced');
    } catch (error) {
      setCloudSyncStatus('error');
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }, []);

  const importLocalThemesToCloud = useCallback(
    async (themes: WordPressThemeBlueprint[]): Promise<number> => {
      const activeUser = auth.currentUser;
      if (!activeUser?.uid || !activeUser.emailVerified || themes.length === 0) return 0;

      setCloudSyncStatus('syncing');
      const existingCloudIds = new Set(cloudThemes.map((t) => sanitizeDocId(t.id)));
      const toImport = themes
        .filter((t) => !existingCloudIds.has(sanitizeDocId(t.id)))
        .slice(0, 30);

      if (toImport.length === 0) {
        setCloudSyncStatus('synced');
        return 0;
      }

      const batchPath = `users/${activeUser.uid}/themes`;
      try {
        const batch = writeBatch(db);
        const profileRef = doc(db, 'users', activeUser.uid);
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
          const displayName = (
            activeUser.displayName ||
            activeUser.email?.split('@')[0] ||
            'Creator'
          )
            .trim()
            .slice(0, 80);
          batch.set(profileRef, {
            uid: activeUser.uid,
            displayName,
            email: (activeUser.email || '').trim().slice(0, 254),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const item of toImport) {
          const safeId = sanitizeDocId(item.id);
          const themeRef = doc(db, 'users', activeUser.uid, 'themes', safeId);
          batch.set(themeRef, buildSavedThemePayload(activeUser.uid, item, true));
        }

        await batch.commit();
        profileReadyRef.current = activeUser.uid;
        setCloudSyncStatus('synced');
        return toImport.length;
      } catch (error) {
        setCloudSyncStatus('error');
        handleFirestoreError(error, OperationType.WRITE, batchPath);
      }
    },
    [cloudThemes],
  );

  const saveDefaultStackToCloud = useCallback(async (stack: StudioDefaultStack) => {
    const activeUser = auth.currentUser;
    if (!activeUser?.uid || !activeUser.emailVerified) return;

    const docPath = `users/${activeUser.uid}/preferences/defaultStack`;
    const profileRef = doc(db, 'users', activeUser.uid);
    const stackRef = doc(db, 'users', activeUser.uid, 'preferences', 'defaultStack');

    setCloudSyncStatus('syncing');
    let currentOp: OperationType = OperationType.GET;
    try {
      let needsProfileCreate = false;
      if (profileReadyRef.current !== activeUser.uid) {
        const profileSnap = await getDoc(profileRef);
        needsProfileCreate = !profileSnap.exists();
      }

      const existingSnap = await getDoc(stackRef);
      const isExisting = existingSnap.exists();
      currentOp = isExisting ? OperationType.UPDATE : OperationType.CREATE;

      if (needsProfileCreate) {
        const batch = writeBatch(db);
        const displayName = (
          activeUser.displayName ||
          activeUser.email?.split('@')[0] ||
          'Creator'
        )
          .trim()
          .slice(0, 80);
        batch.set(profileRef, {
          uid: activeUser.uid,
          displayName,
          email: (activeUser.email || '').trim().slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isExisting) {
          batch.update(stackRef, buildDefaultStackPayload(activeUser.uid, stack, false));
        } else {
          batch.set(stackRef, buildDefaultStackPayload(activeUser.uid, stack, true));
        }
        await batch.commit();
        profileReadyRef.current = activeUser.uid;
      } else if (isExisting) {
        await updateDoc(stackRef, buildDefaultStackPayload(activeUser.uid, stack, false));
        profileReadyRef.current = activeUser.uid;
      } else {
        await setDoc(stackRef, buildDefaultStackPayload(activeUser.uid, stack, true));
        profileReadyRef.current = activeUser.uid;
      }

      setCloudDefaultStack(sanitizeStudioDefaultStack(stack, DEFAULT_THEME_BLUEPRINT));
      setCloudSyncStatus('synced');
    } catch (error) {
      setCloudSyncStatus('error');
      handleFirestoreError(error, currentOp, docPath);
    }
  }, []);

  const deleteDefaultStackFromCloud = useCallback(async () => {
    const activeUser = auth.currentUser;
    if (!activeUser?.uid || !activeUser.emailVerified) return;

    const docPath = `users/${activeUser.uid}/preferences/defaultStack`;
    const stackRef = doc(db, 'users', activeUser.uid, 'preferences', 'defaultStack');

    setCloudSyncStatus('syncing');
    try {
      await deleteDoc(stackRef);
      setCloudDefaultStack(null);
      setCloudSyncStatus('synced');
    } catch (error) {
      setCloudSyncStatus('error');
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }, []);

  return (
    <CloudAuthContext.Provider
      value={{
        user,
        authReady,
        isSigningIn,
        authError,
        driveAccessToken,
        driveUserEmail,
        isConnectingDrive,
        driveAuthError,
        cloudThemes,
        cloudDefaultStack,
        cloudSyncStatus,
        signInWithGoogle,
        connectGoogleDrive,
        clearDriveToken,
        signOutUser,
        saveThemeToCloud,
        deleteThemeFromCloud,
        saveDefaultStackToCloud,
        deleteDefaultStackFromCloud,
        importLocalThemesToCloud,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </CloudAuthContext.Provider>
  );
}

export function useCloudAuth(): CloudAuthContextValue {
  const ctx = useContext(CloudAuthContext);
  if (!ctx) {
    throw new Error('useCloudAuth must be used inside CloudAuthProvider');
  }
  return ctx;
}
