# Project, Environment & Deployment Workflow

## 1. Environments
| Environment | Source | `NEXT_PUBLIC_APP_ENV` | Purpose |
| :--- | :--- | :--- | :--- |
| **Development** | Local machine (`.env.local`) | `development` | Local coding & testing (`npm run dev`) |
| **Staging** | Vercel Preview / `staging` branch | `staging` | Pre-production QA before merging to `main` |
| **Production** | Vercel Production / `main` branch | `production` | Live Madrasa SaaS application |

- Copy `.env.example` to `.env.local` for local development.
- `.env*` files (except `.env.example`) are excluded from Git via `.gitignore`.
- Set `NEXT_PUBLIC_FIREBASE_*` in **Vercel → Project Settings → Environment Variables** separately for **Preview** (staging) and **Production**.

## 2. Single Source of Truth for Firebase
- All Firebase client initialization (`firebaseApp`, `firebaseAuth`, `firestoreDb`, `getSecondaryAuth`, `getFirebaseAnalytics`) is maintained in `src/lib/firebase.ts`.
- Security rules and composite indexes are maintained in `firestore.rules` and `firestore.indexes.json`.

## 3. Git & Deployment Checklist
Before pushing to `main`:
```bash
npm run typecheck
npm test
npm run build
```
Then push to GitHub:
```bash
git push origin main
```
Vercel automatically deploys `main` to Production and feature/staging branches to Preview URLs.

## 4. Backup Recommendations
- **Code Backup:** Maintained in Git (`origin` on GitHub).
- **Firestore Backup:** Enable scheduled Firestore exports in Google Cloud Console (`madrasa-mngt`) to a Cloud Storage bucket before production launch.
