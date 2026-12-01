# Parental Control App

A parental control app for the Play Store and App Store. Parents lock the child's phone, set screen-time
limits and schedules, and block adult and gambling sites. On Android, they also get instant alerts when
the child tries to open one.

| Part | Folder | Status |
| --- | --- | --- |
| Backend API (NestJS + PostgreSQL) | [`backend/`](backend/README.md) | MVP built and tested |
| Parent app (Flutter) | `parent_app/` | next |
| Child app, Android (Kotlin, VpnService) | `child_android/` | next |
| Child app, iOS (Screen Time API) | `child_ios/` | after Apple approves the Family Controls entitlement |
| Admin panel (web) | `admin/` | later |

## Quick start

```bash
docker compose up --build
# API:  http://localhost:3000/api/v1
# Docs: http://localhost:3000/docs
```

See [backend/README.md](backend/README.md) for setup, the plan limits, how alerts work and the API contract for the child phone.
