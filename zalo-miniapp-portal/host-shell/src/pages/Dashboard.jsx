import React, { useState, Suspense, useRef, useEffect } from 'react';

// Note: we intentionally do not use Module Federation runtime here in dev
// to avoid eager attempts to fetch a /remoteEntry.js that may 404. Instead
// we dynamically import the remote module URL when the remote is healthy.

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    // you could log to monitoring here
    // console.error('ErrorBoundary caught', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 bg-red-50 border border-red-200 rounded">
          <h4 className="text-lg font-semibold text-red-700">An error occurred</h4>
          <pre className="text-sm text-red-600 mt-2">{String(this.state.error)}</pre>
          <div className="mt-3">
            <button
              className="px-3 py-1 bg-red-600 text-white rounded"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Dashboard() {
  const [selectedUser, setSelectedUser] = useState(null);
  const iframeRef = useRef(null);

  // remote health / availability state
  const [remoteReady, setRemoteReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [remoteError, setRemoteError] = useState(null);

  // In dev we check the direct module URL rather than a federation remoteEntry
  const REMOTE_URL = 'http://localhost:3001/RemoteReactApp.jsx';
  const REMOTE_BASE = 'http://localhost:3001';
  const [LazyRemote, setLazyRemote] = useState(null);

  // listen for messages from iframe (remote-angular)
  useEffect(() => {
    const onMessage = (ev) => {
      const { type, payload } = ev.data || {};
      if (type === 'REMOTE_USER_SELECTED') {
        setSelectedUser(payload);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // send theme/user to iframe when selectedUser changes
  useEffect(() => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'HOST_SELECTED_USER', payload: selectedUser }, '*');
    }
  }, [selectedUser]);

  // health check for remoteEntry.js with simple retry logic
  useEffect(() => {
    let cancelled = false;
    const maxAttempts = 6;

    async function check() {
      setChecking(true);
      setRemoteError(null);
      for (let i = 0; i < maxAttempts && !cancelled; i++) {
        setAttempts(i + 1);
        try {
          const res = await fetch(REMOTE_URL, { method: 'GET', cache: 'no-store' });
          if (res.ok) {
            setRemoteReady(true);
            setChecking(false);
            return;
          }
        } catch (err) {
          // swallow and retry
          // console.warn('remote check failed', err);
        }
        // wait before next attempt
        await new Promise((r) => setTimeout(r, 800));
      }
      if (!cancelled) {
        setRemoteError(`Could not reach remote at ${REMOTE_URL} after ${maxAttempts} attempts.`);
        setChecking(false);
      }
    }
    check();
    return () => { cancelled = true; };
  }, []);

  const openRemote = () => window.open(REMOTE_BASE + '/', '_blank');
  const retryCheck = () => {
    setAttempts(0);
    setRemoteReady(false);
    setRemoteError(null);
    setChecking(true);
    // trigger the effect by changing a key - simplest is to re-run the check by calling fetch flow directly
    (async () => {
      try {
        const res = await fetch(REMOTE_URL, { method: 'GET', cache: 'no-store' });
        if (res.ok) {
          setRemoteReady(true);
          setRemoteError(null);
          setChecking(false);
          return;
        }
      } catch (err) {
        setRemoteError(String(err));
      }
      setChecking(false);
    })();
  };

  // Ensure the remote's Vite client and React preamble are loaded into the host
  // page context so Vite's react plugin (react-refresh) can operate when we
  // dynamically import a module served by the remote dev server.
  async function ensureRemotePreamble() {
    try {
      // load remote @vite/client (enables HMR client)
      if (!document.querySelector(`script[src="${REMOTE_BASE}/@vite/client"]`)) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.type = 'module';
          s.src = `${REMOTE_BASE}/@vite/client`;
          s.onload = () => resolve(null);
          s.onerror = (e) => reject(e);
          document.head.appendChild(s);
        });
      }

      // install react-refresh preamble from remote so plugin-react detects it
      if (!window.__vite_plugin_react_preamble_installed__) {
        const preamble = document.createElement('script');
        preamble.type = 'module';
        preamble.textContent = `import RefreshRuntime from "${REMOTE_BASE}/@react-refresh"; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => (type) => type; window.__vite_plugin_react_preamble_installed__ = true;`;
        document.head.appendChild(preamble);
      }
      return true;
    } catch (err) {
      // ignore — caller will handle fallback
      return false;
    }
  }

  return (
    <div className="p-4">
      <h2 className="text-2xl font-semibold mb-4">Dashboard</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <div className="mb-4">
            <h3 className="text-lg font-medium">Users (Remote Angular)</h3>
          </div>
          <div className="border rounded-lg overflow-hidden">
            <iframe
              ref={iframeRef}
              title="remote-angular"
              src="http://localhost:4200/?embedded=true"
              style={{ width: '100%', height: 560, border: 'none' }}
            />
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="mb-4">
            <h3 className="text-lg font-medium">Charts & KPI (Remote React)</h3>
          </div>
          <div className="border rounded-lg p-4 bg-gray-50 min-h-[200px]">
            {remoteReady ? (
              <ErrorBoundary>
                <Suspense fallback={<div>Loading charts...</div>}>
                  {
                    (() => {
                      // When the remote becomes available, ensure the preamble is present
                      // then dynamically create a lazy component. We keep the LazyRemote
                      // in state so it survives re-renders.
                      if (!LazyRemote) {
                        // kick off preamble + dynamic import
                        ensureRemotePreamble().then(() => {
                          setLazyRemote(() => React.lazy(() => import(/* @vite-ignore */ REMOTE_URL)));
                        }).catch(() => {
                          // fallthrough; user can Retry
                        });
                        return <div>Preparing remote...</div>;
                      }
                      const R = LazyRemote;
                      return <R selectedUser={selectedUser} />;
                    })()
                  }
                </Suspense>
              </ErrorBoundary>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-700">Remote charts are not available.</p>
                <p className="text-sm text-gray-600">Check that the remote app is running on port <strong>3001</strong>.</p>
                {checking && <p className="text-sm text-blue-600">Checking remote availability... (attempt {attempts})</p>}
                {remoteError && <p className="text-sm text-red-600">{remoteError}</p>}
                <div className="flex gap-2">
                  <button className="px-3 py-1 bg-blue-600 text-white rounded" onClick={openRemote}>Open Remote</button>
                  <button className="px-3 py-1 bg-gray-200 rounded" onClick={retryCheck}>Retry</button>
                </div>
                <div className="text-xs text-gray-500 mt-2">Tip: Start the remote with <code>cd remote-react && npm run dev</code></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
