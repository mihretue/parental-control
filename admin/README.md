# Admin panel

React + Vite web panel for the team running the service.

- **Overview:** parents, families, Premium share, devices active in the last 24 h, alerts, blocklist versions
- **Families:** newest first, plan status, and "Give Premium" for parents who paid by bank transfer or cash
- **Blocklists:** add or remove sites per category (adult, gambling, drugs, violence). Phones pick up the new version on their next sync.
- **Activation codes:** generate codes for agents, schools or Telebirr sales, then copy them or download a CSV

## Run

```bash
npm install
npm run dev          # http://localhost:5173, proxies /api to the backend on :3000
npm run build        # static files in dist/; serve them anywhere
```

For a deployed backend, set `VITE_API_URL=https://api.example.com` before `npm run build`.

Sign in with a phone number or email that has the admin role. On the server, run
`npm run make-admin -- 0911223344` once, after that person has signed in to the app or this panel.
