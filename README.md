# VentureLens | Indian Startup Funding Analytics

VentureLens turns historical startup funding records into an interactive dashboard for exploring deal activity, sector concentration, city trends, and investor participation.

[Open the Vercel dashboard](https://venture-lens-mu.vercel.app/) · [Local setup](#run-locally) · [Sample dataset](data/raw/indian_startup_funding.csv)

## Engineering Highlights

- **Data engineering:** Python-based ETL pipeline for data validation, transformation, and structured PostgreSQL ingestion.
- **Multidimensional analytics:** OLAP-style exploration across industries, cities, investors, startups, and funding stages.
- **Predictive analytics:** Linear regression-based forecasting using historical annual funding totals.
- **Startup intelligence:** Rule-based venture scoring and investor matching using historical funding records.
- **Data visualization:** 12 interactive dashboard views for funding trends, sector analysis, and investor participation.
- **Dataset coverage:** Analysis of 1,100 funding rounds, 180 startups, and 26 investors, representing $28.09 billion in recorded sample funding.
- **Dual architecture:** Streamlit for live PostgreSQL analytics and Vercel for precomputed, on-demand JSON snapshots.
- **Deployment security:** Static dashboard delivery without exposing database credentials or requiring runtime application secrets.

## Video demo

**[Watch the VentureLens walkthrough (1:52)](https://cdn.jsdelivr.net/gh/blanushka004/VentureLens@8de271fba2dd6cc8bbdca253ca603a1e0d4d61a1/docs/demo/walkthrough.mp4)** · [Download MP4](https://github.com/blanushka004/VentureLens/raw/refs/heads/main/docs/demo/walkthrough.mp4)

Explore funding rounds, filter startups by industry and evaluate a sample venture.

<a href="https://cdn.jsdelivr.net/gh/blanushka004/VentureLens@8de271fba2dd6cc8bbdca253ca603a1e0d4d61a1/docs/demo/walkthrough.mp4"><img src="docs/demo/preview.jpg" alt="Play the VentureLens demo (1:52)" width="540"></a>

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

## Architecture

```mermaid
flowchart TD
    CSV["Funding CSV"] --> ETL["Python ETL"]
    ETL --> DB[("PostgreSQL")]
    DB --> Query["SQLAlchemy analytics"]
    Query --> Live["Streamlit and Plotly"]
    Query --> Export["Python snapshot export"]
    Export --> Files["JSON snapshots and reports"]
    Files --> Static["Static dashboard on Vercel"]
```

The [ETL pipeline](etl/) validates columns, parses amounts and dates, and loads startups, rounds and investor relationships into PostgreSQL. The two interfaces use those records differently.

- **Streamlit** runs [analytics queries](analytics/) against PostgreSQL when users explore the data.
- **Vercel** serves [precomputed snapshots](frontend/data/) on demand. To publish updated numbers, run the [exporter](frontend/export_data.py) against the refreshed database and redeploy the frontend. The hosted dashboard needs no database credentials.

The [forecasting module](forecasting/) fits a linear model to annual totals. [Startup scoring and investor matching](ai/) use rules based on the entered profile and historical records.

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
