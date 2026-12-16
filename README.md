# VentureLens | Indian Startup Funding Analytics

VentureLens turns historical startup funding records into an interactive dashboard for exploring deal activity, sector concentration, city trends, and investor participation.

[Open the Vercel dashboard](https://venture-lens-mu.vercel.app/) · [Local setup](#run-locally) · [Sample dataset](data/raw/indian_startup_funding.csv)

## Project metrics

| Bundled dataset | Value |
| --- | ---: |
| Funding rounds, 2020–2025 | 1,100 |
| Startups | 180 |
| Investors | 26 |
| Recorded funding | $28.09 billion |
| Dashboard views | 12 |

The [dashboard snapshot](frontend/data/overview.json) summarizes the [sample CSV](data/raw/indian_startup_funding.csv). The figures apply only to this sample.

## Explore the dashboard

| View | Questions you can explore |
| --- | --- |
| Executive Overview | How much funding is recorded and how does activity change over time? |
| Industry and Geography | Which sectors or cities account for the most recorded funding? |
| Investor Intelligence | Which investors appear across startups and funding rounds? |
| Startup Explorer and OLAP | How do funding patterns change when you group or filter the data? |
| Funding Forecast and Reports | What does a linear trend project, and which results can be exported? |

## Data flow

```mermaid
flowchart LR
    CSV[Historical funding CSV] --> ETL[Python ETL]
    ETL --> DB[(PostgreSQL)]
    DB --> Queries[SQLAlchemy analytics]
    Queries --> UI[Streamlit and Plotly]
    Queries --> Model[Linear funding projection]
    Model --> UI
```

The ETL layer checks required columns, parses dates and amounts, and loads startups, funding rounds, investors, and their relationships. The analytics modules serve reusable queries to the Streamlit pages. Startup scoring and investor matching use rule-based logic.

## Run locally

Create an empty PostgreSQL database and set `DATABASE_URL` to its connection URL. Run these commands from the repository root.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m database.init_db
python -m etl.load
python -m streamlit run app.py
```

Use a fresh database for the initial import. For Streamlit Community Cloud, use `app.py` as the entry point and provide `DATABASE_URL` through the deployment environment. Initialize and load the database before using the dashboard.

## How to interpret the results

The dashboard reflects the historical records in the bundled CSV. The funding forecast uses linear regression on annual totals. The repository includes manual analytics check scripts. Forecast backtesting and assertion-based checks for aggregate totals are still open.

## Vercel frontend

The static frontend in `frontend/` hosts all 12 dashboard views. It uses per-view snapshots of
the bundled historical dataset and fetches each view's data on demand. The frontend needs no
database or application secrets at runtime. The Streamlit entry point is available for live
database queries and report regeneration.

In Vercel, import this GitHub repository, set **Root Directory** to `frontend`, and choose the
**Other** framework preset. The build command and output directory are declared in
`frontend/vercel.json`. The local equivalent is:

```bash
cd frontend
node build.mjs
python3 -m http.server 8000 --directory dist
```

To refresh the snapshots, initialize a fresh PostgreSQL database with the checked-in public CSV
using the setup steps above. From the repository root, run
`python -m frontend.export_data` and commit the resulting files in `frontend/data/`.
Use the database seeded with public data for this export because Vercel serves these files publicly.
