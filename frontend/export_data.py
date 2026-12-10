"""Export public analytics from a fresh database seeded with the bundled CSV."""

import csv
import json
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Preformatted, SimpleDocTemplate

from ai.insights import AIInsights
from ai.venture_agent import VentureAgent
from analytics import (
    funding_analysis, geographic_analysis, industry_analysis, investor_analysis,
    olap_queries, overview, startup_analysis,
)
from forecasting.funding_generator import FundingForecaster
from reports.report_generator import ReportGenerator

DATA = Path(__file__).resolve().parent / "data"


def serialize(value):
    if isinstance(value, Decimal):
        return int(value) if value == int(value) else float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if hasattr(value, "item"):
        return value.item()
    raise TypeError(f"Unsupported snapshot value: {type(value)}")


def save(name, data):
    payload = json.dumps(data, default=serialize, allow_nan=False, separators=(",", ":"))
    (DATA / f"{name}.json").write_text(payload + "\n", encoding="utf-8")


def queries(module):
    return {
        name.removeprefix("get_"): fn()
        for name, fn in vars(module).items()
        if name.startswith("get_") and name != "get_startup_funding_history"
    }


def main():
    DATA.mkdir(exist_ok=True)
    for name, module in (
        ("overview", overview), ("startups", startup_analysis), ("funding", funding_analysis),
        ("industries", industry_analysis), ("investors", investor_analysis),
        ("geography", geographic_analysis),
    ):
        save(name, queries(module))

    startups = startup_analysis.get_top_funded_startups(500)
    save("explorer", {
        "startups": startups,
        "history": {row["startup_name"]: startup_analysis.get_startup_funding_history(
            row["startup_name"]
        ) for row in startups},
    })

    olap = {
        name.removeprefix("funding_"): fn()
        for name, fn in vars(olap_queries).items()
        if name.startswith(("funding_rollup", "funding_drilldown", "funding_pivot"))
        or name in ("industry_drilldown_to_startups", "city_drilldown_to_industry")
    }
    olap["cube"] = overview.execute_query("""
        SELECT i.industry_name, l.city, f.funding_year, COUNT(*) AS funding_rounds,
               COALESCE(SUM(f.funding_amount_usd), 0) AS total_funding
        FROM funding_rounds f JOIN startups s USING (startup_id)
        JOIN industries i USING (industry_id) JOIN locations l USING (location_id)
        GROUP BY i.industry_name, l.city, f.funding_year
    """)
    save("olap", olap)

    forecaster = FundingForecaster()
    save("forecast", {str(year): forecaster.get_forecast_summary(years_ahead=year)
                      for year in range(1, 6)})
    agent = VentureAgent()
    save("insights", {"sections": AIInsights().generate_all_insights(),
                      "answers": {topic: agent.answer(topic) for topic in
                                  ("forecast", "industry", "investor", "startup", "overview")}})

    generator = ReportGenerator()
    report = generator.generate_report()
    report_text = generator.generate_text_report()
    save("report", report)
    (DATA / "report.txt").write_text(report_text, encoding="utf-8")
    with (DATA / "summary.csv").open("w", newline="", encoding="utf-8") as target:
        summary = report["executive_summary"]
        writer = csv.DictWriter(target, fieldnames=summary, lineterminator="\n")
        writer.writeheader()
        writer.writerow(summary)
    document = SimpleDocTemplate(str(DATA / "report.pdf"), title="VentureLens Executive Intelligence Report")
    document.build([Preformatted(report_text, getSampleStyleSheet()["Code"], maxLineLength=82)])

    save("matches", overview.execute_query("""
        SELECT i.investor_name, ind.industry_name, l.city,
               COUNT(*) AS investments_count, ARRAY_AGG(DISTINCT s.startup_id) AS startup_ids
        FROM investments inv JOIN investors i USING (investor_id)
        JOIN funding_rounds f USING (round_id) JOIN startups s USING (startup_id)
        JOIN industries ind USING (industry_id) JOIN locations l USING (location_id)
        GROUP BY i.investor_name, ind.industry_name, l.city
    """))


if __name__ == "__main__":
    main()
