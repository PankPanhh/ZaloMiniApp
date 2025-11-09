# Zalo MiniApp Portal - Mini Dashboard (Host + Remote React + Remote Angular)

This repository demonstrates a simple Zalo MiniApp-like portal (host shell) that integrates multiple remotes:

- host-shell (React + Vite) - main portal (provides a `window.zmp` mock SDK)
- remote-react (React + Vite) - a remote application loaded via Module Federation
- remote-angular (Angular 15) - a remote application served via `ng serve` and embedded via an iframe

The goal: show how the host loads, mounts, and communicates with remotes (both Module Federation and iframe-based), and to illustrate simple cross-app communication using `window` globals and `postMessage`.

## What changed

- `host-shell/src/App.jsx` now:
  - loads `remote-react` via Module Federation (already configured)
  - can embed the Angular remote in an `iframe` and send/receive messages using `window.postMessage`
  - exposes user info via `window.zmp` mock SDK (see `host-shell/src/public/mock-zmp-sdk.js`)

- `remote-react/src/RemoteReactApp.jsx` now:
  - reads user info from `window.zmp` and displays it
  - can send a ping message to the host and show a toast via `window.zmp`

- `remote-angular/src/app/app.component.ts` / `.html` now:
  - listens for `postMessage` from host to receive `HOST_USER`
  - displays the user info and can send a message back to the host

## How to run (Windows / PowerShell)

Open three terminals (or use a terminal multiplexer) and run each app:

1) Start the Angular remote (default port 4200):

```powershell
cd .\remote-angular
npm install
npm start
```

2) Start the React remote (Vite port configured to 3001):

```powershell
cd ..\remote-react
npm install
npm run dev
```

3) Start the Host shell (Vite port configured to 5173):

```powershell
cd ..\host-shell
npm install
npm run dev
```

Notes:
- The React remote's Vite config exposes `remoteEntry.js` and the host's Vite config consumes it via Module Federation.
- The Angular remote is embedded via an iframe at `http://localhost:4200/?embedded=true`. When loaded it posts a `REMOTE_ANGULAR_READY` message to the host; the host responds by posting `HOST_USER` with the user object.
- Communication uses `window.postMessage` (simple demo). In production you must validate message origins and use robust message protocols.

## How to test the integration

- Open the host URL: `http://localhost:5173`.
- Click `Mở Remote React` to dynamically load the React remote via Module Federation. The remote will read `window.zmp.getUserInfo()` and show the user's name.
- Click `Mở Remote Angular` to embed the Angular app in an iframe. The host will send the user object to the iframe; the iframe shows the user and can send a message back to the host.
- Try the buttons inside each remote to send pings or toasts to the host.

## Next steps / improvements

- Add origin checks to all `postMessage` handlers.
- Use Module Federation for the Angular remote as well (requires Angular module federation setup).
- Implement a small shared event bus or use the Zalo MiniApp SDK (zmp) more fully.
- Add unit/integration tests.

---

If you want, I can also:
- add proper start scripts and a root-level package manager workspace (pnpm/workspaces) to start all three with a single command,
- or convert the Angular remote to Module Federation via `@angular-architects/module-federation` to import it directly into the host.

Which would you like next?