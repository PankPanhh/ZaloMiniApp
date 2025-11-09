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

  // For federation we check the remoteEntry so the federation runtime can load the remote
  const REMOTE_ENTRY = 'http://localhost:3001/remoteEntry.js';
  const REMOTE_BASE = 'http://localhost:3001';
  const [LazyRemote, setLazyRemote] = useState(null);
  const remoteWinRef = useRef(null);

  // listen for messages from iframe (remote-angular)
  useEffect(() => {
    const onMessage = (ev) => {
      const { type, payload } = ev.data || {};
      console.log('[Host] received postMessage from iframe/remote:', type, payload);
      if (type === 'REMOTE_USER_SELECTED') {
        console.log('[Host] setting selectedUser from remote-angular:', payload);
        setSelectedUser(payload);
      }
      if (type === 'REMOTE_PING') {
        console.log('[Host] received REMOTE_PING:', payload);
      }
      if (type === 'REMOTE_ANGULAR_READY') {
        console.log('[Host] remote-angular ready', payload);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // send theme/user to iframe when selectedUser changes
  useEffect(() => {
    if (iframeRef.current?.contentWindow) {
      console.log('[Host] posting HOST_SELECTED_USER to iframe', selectedUser);
      iframeRef.current.contentWindow.postMessage({ type: 'HOST_SELECTED_USER', payload: selectedUser }, '*');
    }
    // also post to remote window if opened as fallback (non-MF)
    try {
      const rw = remoteWinRef.current;
      if (rw && !rw.closed) {
        console.log('[Host] posting HOST_SELECTED_USER to remote window', selectedUser);
        rw.postMessage({ type: 'HOST_SELECTED_USER', payload: selectedUser }, '*');
      }
    } catch (e) {
      console.warn('Error posting to remote window', e);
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
          const res = await fetch(REMOTE_ENTRY, { method: 'GET', cache: 'no-store' });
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
  const openRemoteWindow = () => {
    try {
      const w = window.open(REMOTE_BASE + '/', '_blank');
      remoteWinRef.current = w;
      return w;
    } catch (e) {
      console.warn('Could not open remote window', e);
      return null;
    }
  };
  const retryCheck = () => {
    setAttempts(0);
    setRemoteReady(false);
    setRemoteError(null);
    setChecking(true);
    // trigger the effect by changing a key - simplest is to re-run the check by calling fetch flow directly
    (async () => {
      try {
        const res = await fetch(REMOTE_ENTRY, { method: 'GET', cache: 'no-store' });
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

  // No dev-time preamble here — we will rely on Module Federation to provide
  // a single React instance (shared) so hooks remain valid.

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
                        // kick off dynamic import via Module Federation runtime
                        setLazyRemote(() => React.lazy(() => import('remote_react/RemoteReactApp')));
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
                  <button className="px-3 py-1 bg-blue-600 text-white rounded" onClick={openRemoteWindow}>Open Remote</button>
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
