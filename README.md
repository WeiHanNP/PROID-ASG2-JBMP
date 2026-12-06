# PROID-ASG2-JBMP
Jalan Besar Mystery Passport

## Local development

The app has a Vite/React frontend and a FastAPI backend. Start them in separate terminals from the repository root.

### Backend (PowerShell)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

The API is available at `http://localhost:8000`; interactive API docs are at `http://localhost:8000/docs`. On first startup, it creates `backend/jbmp.db` and seeds the demo account `@john` / `password123`.

### Frontend (second PowerShell terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend on port 8000.

### Start both together

After setting up the backend virtual environment and installing frontend dependencies, run `.\start.ps1` from the repository root. It opens the backend and frontend in separate PowerShell windows.

### Configuration

The backend uses SQLite by default. Set `DATABASE_URL` to a SQLAlchemy-compatible URL to use another database. Set `JWT_SECRET_KEY` to a strong random value outside local development; production startup fails if it is missing. `JWT_EXPIRE_MINUTES` can be used to configure token lifetime (default: 60 minutes).

The demo credentials are for local testing only. Remove or change the demo seed before deploying this app.

### Database schema

The SQLite schema is created and updated when the backend starts. It includes `users`, `checkpoints`, `user_progress`, and `reward_redemptions`. Checkpoints can optionally store geographic coordinates in the nullable `lat` and `lng` columns. Existing users are retained when the legacy `mode` column is migrated to `explorer_mode`; the previous `meet_and_match` value is stored as `meet_match`. The API continues to accept and return `meet_and_match` for compatibility with the frontend.
