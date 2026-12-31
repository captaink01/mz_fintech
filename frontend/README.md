# Mz Fintech web app

Follow the [root quick start](../README.md#run-locally) to start the local API first. The frontend uses React 19, React Router 7, Vite 8 and Tailwind CSS 4.

Run `npm run dev`, `npm run lint`, `npm test` or `npm run e2e` in this directory. The browser suite launches both servers and needs backend dependencies and Chromium. Set `VITE_API_URL` before `npm run build`. Only put a public API URL in frontend configuration.

- [AuthProvider](src/context/AuthContext.jsx) restores a session from the API.
- [useAccount](src/hooks/useAccount.js) refreshes balances and flags stale data.
- [Transfer](src/pages/Transfer.jsx) handles enquiry, review, retry and receipt states.
- [Tests](test/Transfer.test.jsx) exercise delayed responses and interrupted transfers.
