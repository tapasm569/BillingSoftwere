import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential,
  setPersistence, browserLocalPersistence, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, setDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDwYNvheUOdEnLgyjvsqhKj-uIyOR_GRGM",
  authDomain: "billingsoftwere.firebaseapp.com",
  projectId: "billingsoftwere",
  storageBucket: "billingsoftwere.firebasestorage.app",
  messagingSenderId: "258962803184",
  appId: "1:258962803184:web:8eb7c534e0165bcc0a3535"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});

const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

const SYNCED_COLLECTIONS = [
  'items', 'customers', 'salesOrders', 'invoices', 'customerPayments',
  'returns', 'creditNotes', 'adjustments', 'vendors', 'purchaseOrders',
  'purchaseReceives', 'bills', 'paymentsMade', 'vendorCredits', 'sessions', 'packages'
];

let unsubscribers = [];

function setAuthMsg(text, isErr = false) {
  const el = document.getElementById('auth-status-msg');
  if (el) {
    el.textContent = text;
    el.style.color = isErr ? 'var(--red)' : 'var(--muted)';
  }
}

function clearListeners() {
  unsubscribers.forEach(u => { try { u(); } catch (_) {} });
  unsubscribers = [];
}

function parseJwtPayload(token) {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const norm = part.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(norm));
  } catch (_) {
    return null;
  }
}

window.fbBridge = {
  async signInGoogle() {
    if (window.posAPI?.googleSignIn) {
      const { idToken } = await window.posAPI.googleSignIn();
      const cred = GoogleAuthProvider.credential(idToken);
      try {
        return await signInWithCredential(auth, cred);
      } catch (fbErr) {
        // Fallback: use verified Google ID token profile if Firebase credential exchange is blocked
        const claim = parseJwtPayload(idToken);
        if (claim && claim.sub) {
          return {
            user: {
              uid: 'google_' + claim.sub,
              email: claim.email || '',
              displayName: claim.name || claim.email || 'Store Owner',
              photoURL: claim.picture || ''
            },
            localTokenOnly: true,
            fbError: fbErr.message
          };
        }
        throw fbErr;
      }
    }
    await setPersistence(auth, browserLocalPersistence);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return signInWithPopup(auth, provider);
  },

  async signOutUser() {
    clearListeners();
    try { return await signOut(auth); } catch (_) {}
  },

  async syncRecords(uid, stateObj, dirtySet, clientId) {
    const writes = [];
    const pushAll = dirtySet.size === 0;

    if (pushAll || dirtySet.has('settings:main')) {
      const safeStore = Object.assign({}, stateObj.store);
      delete safeStore.gstApiKey;
      writes.push(
        setDoc(doc(db, "stores", uid, "meta", "settings"), {
          store: safeStore,
          priceLists: stateObj.priceLists,
          compositeItems: stateObj.compositeItems,
          _clientId: clientId,
          _updatedAt: Date.now()
        }, { merge: true })
      );
    }

    SYNCED_COLLECTIONS.forEach(colName => {
      const arr = stateObj[colName] || [];
      arr.forEach(rec => {
        if (!rec || !rec.id || (colName === 'customers' && rec.id === 'c0')) return;
        const key = `${colName}:${rec.id}`;
        if (pushAll || dirtySet.has(key)) {
          rec._updatedAt = Date.now();
          rec._clientId = clientId;
          writes.push(
            setDoc(doc(db, "stores", uid, colName, String(rec.id)), rec, { merge: true })
          );
        }
      });
    });

    if (writes.length) await Promise.all(writes);
  },

  subscribeStore(uid, onUpdate) {
    clearListeners();

    const unsubMeta = onSnapshot(doc(db, "stores", uid, "meta", "settings"), { includeMetadataChanges: true }, (snap) => {
      if (snap.exists()) {
        onUpdate('settings', [snap.data()], {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache
        });
      }
    }, (err) => {
      if (err.code === 'permission-denied') {
        cloudAuthVerified = false;
        refreshSyncBadge();
      }
    });
    unsubscribers.push(unsubMeta);

    SYNCED_COLLECTIONS.forEach(colName => {
      const u = onSnapshot(collection(db, "stores", uid, colName), { includeMetadataChanges: true }, (snap) => {
        const docs = snap.docs.map(d => d.data());
        onUpdate(colName, docs, {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache
        });
      }, () => {});
      unsubscribers.push(u);
    });
  }
};

function mergeRemoteRecords(colName, remoteDocs) {
  if (colName === 'settings') {
    const data = remoteDocs[0];
    if (!data || data._clientId === CLIENT_ID) return false;
    if (data.store) {
      delete data.store.gstApiKey;
      st.store = Object.assign(st.store, data.store);
    }
    if (Array.isArray(data.priceLists)) st.priceLists = data.priceLists;
    if (Array.isArray(data.compositeItems)) st.compositeItems = data.compositeItems;
    return true;
  }

  let changed = false;
  const localArr = st[colName] || [];
  remoteDocs.forEach(rDoc => {
    if (!rDoc || !rDoc.id || rDoc._clientId === CLIENT_ID) return;
    const idx = localArr.findIndex(x => x.id === rDoc.id);
    if (idx === -1) {
      localArr.unshift(rDoc);
      changed = true;
    } else {
      const localTs = localArr[idx]._updatedAt || 0;
      const remoteTs = rDoc._updatedAt || 0;
      if (remoteTs > localTs) {
        if (Math.abs(remoteTs - localTs) < 5000 && localArr[idx]._clientId !== rDoc._clientId) {
          st.conflicts.unshift({
            id: genDocId('CNF-'),
            time: new Date().toLocaleTimeString(),
            collection: colName,
            recordId: rDoc.id,
            detail: 'Concurrent update merged from another counter'
          });
        }
        localArr[idx] = rDoc;
        changed = true;
      }
    }
  });
  st[colName] = localArr;
  return changed;
}

window.hydrateUserSession = function(userObj, verified = false) {
  currentUser = {
    uid: userObj.uid,
    email: userObj.email || '',
    displayName: userObj.displayName || userObj.email || 'Store Owner',
    photoURL: userObj.photoURL || userObj.picture || (currentUser && currentUser.photoURL) || ''
  };
  cloudAuthVerified = verified || !navigator.onLine;
  try { localStorage.setItem(SAVED_USER_KEY, JSON.stringify(currentUser)); } catch (_) {}

  st = loadLocal(currentUser.uid);
  if (!st.store.cashier) st.store.cashier = currentUser.displayName;

  document.getElementById('auth-screen').classList.add('hidden');
  refreshSyncBadge();

  if (!st.store.setupDone) {
    openFirstTimeSetup();
  } else {
    document.getElementById('setup-screen').classList.add('hidden');
    render();
    focusScan();
  }

  if (verified && !String(userObj.uid).startsWith('google_')) {
    window.fbBridge.subscribeStore(currentUser.uid, (colName, docs, meta) => {
      cloudHasPending = meta.hasPendingWrites;
      refreshSyncBadge();
      isApplyingRemote = true;
      const changed = mergeRemoteRecords(colName, docs);
      if (changed) {
        try { localStorage.setItem(localKey(currentUser.uid), JSON.stringify(st)); } catch (_) {}
        if (st.store.setupDone) {
          document.getElementById('setup-screen').classList.add('hidden');
          render();
        }
      }
      isApplyingRemote = false;
    });
  }
};

// Immediate session check on load
(function bootSavedSession() {
  try {
    const cached = JSON.parse(localStorage.getItem(SAVED_USER_KEY) || 'null');
    if (IS_SALESPERSON_APP) {
      document.getElementById("auth-screen").classList.remove("hidden");
      switchLoginTab("salesperson");
      document.getElementById("tab-owner-login").style.display = "none";
      const wrap = document.getElementById("sp-store-code-wrap");
      const savedUid = localStorage.getItem("retail_pos_linked_store_uid") || "";
      if (wrap) wrap.style.display = savedUid ? "none" : "block";
      if (savedUid && document.getElementById("sp-login-store")) document.getElementById("sp-login-store").value = savedUid;
      setAuthMsg("Salesperson Counter App — Enter your credentials.");
      return;
    }
    if (cached && cached.uid) {
      window.hydrateUserSession(cached, false);
    } else {
      setAuthMsg('Click "Sign in with Google" to continue.');
    }
  } catch (_) {
    setAuthMsg('Click "Sign in with Google" to continue.');
  }
})();

onAuthStateChanged(auth, (user) => {
  if (user) {
    cloudAuthVerified = true;
    window.hydrateUserSession(user, true);
    if (dirtyRecords.size > 0) flushDirtyToCloud();
  } else {
    const cached = localStorage.getItem(SAVED_USER_KEY);
    if (!cached && !currentUser) {
      document.getElementById('auth-screen').classList.remove('hidden');
      setAuthMsg('Click "Sign in with Google" to continue.');
    }
  }
});

window.triggerGoogleSignIn = async function() {
  const btn = document.getElementById('btn-google-login');
  if (btn) btn.disabled = true;
  setAuthMsg('Opening Google Sign-In in your browser...');
  try {
    const res = await window.fbBridge.signInGoogle();
    if (res?.user) {
      window.hydrateUserSession(res.user, !res.localTokenOnly);
      if (res.localTokenOnly) {
        toast('Signed in with Google (Local Store active)', 'ok');
      }
    }
  } catch (err) {
    const errText = err?.message || String(err) || 'Sign-in failed';
    setAuthMsg(errText, true);
    toast('Login failed: ' + errText, 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.signOutApp = async function() {
  try { localStorage.removeItem(SAVED_USER_KEY); } catch (_) {}
  await window.fbBridge.signOutUser();
  currentUser = null;
  cloudAuthVerified = false;
  st = defaultState();
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  setAuthMsg('Signed out. Click "Sign in with Google" to continue.');
};

window.addEventListener('online', () => {
  refreshSyncBadge();
  if (currentUser && !String(currentUser.uid).startsWith('google_')) {
    toast('Back online — syncing updates to Firestore...', 'ok');
    flushDirtyToCloud();
  }
});
window.addEventListener('offline', () => {
  refreshSyncBadge();
  toast('Offline mode — all changes saved locally', 'warn');
});
