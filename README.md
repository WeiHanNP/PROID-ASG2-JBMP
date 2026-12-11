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

The API is available at `http://localhost:8000`; interactive API docs are at `http://localhost:8000/docs`. On first startup, it creates `backend/jbmp.db` and seeds the demo accounts `@john` / `password123` and `@jane` / `password123`.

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

The SQLite schema is created and updated when the backend starts. It includes `users`, `checkpoints`, `user_progress`, `reward_redemptions`, and `pair_sessions`. Checkpoints can optionally store geographic coordinates in the nullable `lat` and `lng` columns. Progress and reward records can optionally reference a shared pair session. Existing SQLite databases receive these additions without replacing existing progress or redemption records. Existing users are retained when the legacy `mode` column is migrated to `explorer_mode`; the previous `meet_and_match` value is stored as `meet_match`. The API continues to accept and return `meet_and_match` for compatibility with the frontend.

#### `users` — accounts and points

| Column | SQLite type | Constraints / default | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER | Primary key, autoincrement | Unique user ID |
| `username` | TEXT | Not null, unique | Normalized `@handle` |
| `password_hash` | TEXT | Not null | Bcrypt password hash |
| `points` | INTEGER | Not null, default `0` | User's trail point balance |
| `explorer_mode` | TEXT | Not null, default `'solo'` | `'solo'` or `'meet_match'` |
| `created_at` | TEXT | Not null, default `CURRENT_TIMESTAMP` | Account creation time |
| `roles` | TEXT | Not null | User role, such as `User` or `Admin` |

#### `checkpoints` — receipt clues and stories

| Column | SQLite type | Constraints / default | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER | Primary key, autoincrement | Unique checkpoint ID |
| `code` | TEXT | Not null, unique | Receipt number |
| `receipt_type` | TEXT | Not null | Receipt category |
| `title` | TEXT | Not null | Checkpoint label |
| `clue` | TEXT | Not null | Clue or mission prompt |
| `fallback_question` | TEXT | Not null | Question used for fallback verification |
| `fallback_answer` | TEXT | Not null | Expected fallback answer |
| `story_title` | TEXT | Not null | Unlocked story headline |
| `story_body` | TEXT | Not null | Unlocked heritage story |
| `lat` | FLOAT / REAL | Nullable | Optional map latitude |
| `lng` | FLOAT / REAL | Nullable | Optional map longitude |
| `points_award` | INTEGER | Not null, default `20` | Points awarded for completion |
| `is_active` | INTEGER | Not null, default `1` | `1` active; `0` hidden or retired |

#### `user_progress` — completed checkpoints

| Column | SQLite type | Constraints / default | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER | Primary key, autoincrement | Unique completion ID |
| `user_id` | INTEGER | Not null, foreign key → `users.id` | Explorer who completed the checkpoint |
| `pair_id` | INTEGER | Nullable, foreign key → `pair_sessions.id` | Shared pair, or null for solo progress |
| `checkpoint_id` | INTEGER | Not null, foreign key → `checkpoints.id` | Completed checkpoint |
| `method` | TEXT | Not null | Verification method, e.g. `photo_ai` or `fallback_quiz` |
| `points_earned` | INTEGER | Not null, default `20` | Points earned for this completion |
| `completed_at` | TEXT | Not null, default `CURRENT_TIMESTAMP` | Completion time |

Each user can complete a checkpoint once; the table has a unique constraint on (`user_id`, `checkpoint_id`). A partial unique index on (`pair_id`, `checkpoint_id`) also ensures shared checkpoint progress is recorded only once per pair.

#### `reward_redemptions` — redeemed rewards

| Column | SQLite type | Constraints / default | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER | Primary key, autoincrement | Unique redemption ID |
| `user_id` | INTEGER | Not null, foreign key → `users.id` | Explorer who claimed the reward |
| `pair_id` | INTEGER | Nullable, foreign key → `pair_sessions.id` | Shared pair, or null for solo redemption |
| `partner_name` | TEXT | Not null | Partner providing the reward |
| `reward_title` | TEXT | Not null | Reward description |
| `points_spent` | INTEGER | Not null, default `40` | Points spent |
| `redeemed_at` | TEXT | Not null, default `CURRENT_TIMESTAMP` | Redemption time |

#### `pair_sessions` — quarterly shared passports

| Column | SQLite type | Constraints / default | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER | Primary key, autoincrement | Unique pair session ID |
| `user_a_id` | INTEGER | Not null, foreign key → `users.id` | First explorer |
| `user_b_id` | INTEGER | Not null, foreign key → `users.id` | Second explorer |
| `quarter_tag` | TEXT | Not null | Event cycle, e.g. `2027-Q1` |
| `shared_points` | INTEGER | Not null, default `0` | Points shared by the pair |
| `status` | TEXT | Not null, default `'active'` | Pair status: `pending`, `active`, or `completed` |
| `created_at` | TEXT | Not null, default `CURRENT_TIMESTAMP` | Pairing creation time |

Pairing begins as a pending request and becomes active when the other explorer accepts. Only one active pair or pending request is allowed per explorer.

When two explorers accept a pairing, both users' Trail Style changes to Meet-and-Match. Unpairing changes both users' Trail Style back to Solo Detective.

