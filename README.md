# Landslide Early Warning Prototype

A prototype that takes sensor readings from a slope, judges how risky they are and shows the result on a live dashboard.

The sensor data is **simulated**, so you can run the whole system without any hardware. The three agents are rule-based: they use fixed thresholds, not a trained model.

## How it works

1. **Simulator** (`simulation/sensor_sim.py`) sends a reading every 3 seconds. Every 10th reading imitates a landslide.
2. **API** (`ai_core/main.py`, FastAPI) stores the reading and passes it through three agents:
   - **Sentinel** gives points for ground movement above 0.5 mm (2 points) and for vibration above 0.5 (1 point).
   - **Analyst** multiplies the score by 1.5 when soil moisture is above 60%.
   - **Commander** decides: 3 or more is Danger, 1 or more is Warning, anything lower is Normal.
3. **Database** (Supabase) keeps readings, reasoning and alerts.
4. **Dashboard** (`frontend/`, Next.js) shows the map, chart, alert status and reasoning, and updates live.

The "Edge CPU Load" and "LoRa Signal" values on the dashboard are fixed placeholders.

## What you need

- Python 3.10 or newer
- Node.js 20.9 or newer
- A free [Supabase](https://supabase.com) project

## Setup

Run these from the project folder.

**1. Create the tables.** In Supabase, open **SQL Editor**, paste the contents of `database/schema.sql` and run it.

**2. Add your keys.**

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env.local
```

Open both files and fill in the values from your Supabase project's API settings. The API needs the **secret** key and the dashboard needs the **public** key. Don't mix them up: anything in `frontend/.env.local` can be seen in the browser.

**3. Install.**

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm --prefix frontend install
```

## Run

With the virtual environment active:

```bash
npx concurrently -k -n "AI,SENSOR,UI" "uvicorn ai_core.main:app" "python simulation/sensor_sim.py" "npm --prefix frontend run dev"
```

Open http://localhost:3000. The simulator may print a connection error or two while the API starts. The **Force Simulate Danger** button sends a dangerous reading straight away.

## If something goes wrong

| Message | What to do |
|---|---|
| `supabase_url is required` or `supabaseUrl is required` | A settings file is missing or empty. Repeat step 2. |
| `No matching distribution found for click` | Your Python is older than 3.10. |
| `Could not find the table` | Run `database/schema.sql` in Supabase. |
| `violates row-level security policy` | `.env` has the public key. Use the secret key. |

## Tech stack

Python, FastAPI, Next.js, TypeScript, Tailwind CSS, Chart.js, Leaflet, Supabase
