#!/usr/bin/env python3
"""Convert Paper_Catalog.xlsx to the data.js consumed by the static site.

Run: python3 scripts/import_catalog.py /path/to/Paper_Catalog.xlsx
"""
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def column_number(cell_ref):
    letters = re.match(r"[A-Z]+", cell_ref).group(0)
    value = 0
    for letter in letters:
        value = value * 26 + ord(letter) - 64
    return value - 1


def cell_text(cell, shared):
    value = cell.find(NS + "v")
    if cell.get("t") == "s" and value is not None:
        return shared[int(value.text)]
    if cell.get("t") == "inlineStr":
        inline = cell.find(NS + "is")
        return "".join(inline.itertext()) if inline is not None else ""
    return value.text if value is not None else ""


def read_sheet(path):
    with zipfile.ZipFile(path) as archive:
        try:
            strings_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared = ["".join(item.itertext()) for item in strings_root.iter(NS + "si")]
        except KeyError:
            shared = []
        root = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in root.iter(NS + "row"):
        values = []
        for cell in row.iter(NS + "c"):
            index = column_number(cell.get("r"))
            while len(values) <= index:
                values.append("")
            values[index] = cell_text(cell, shared).strip()
        rows.append(values)
    return rows


TOPIC_RULES = [
    ("Rank-sum tests", "秩和檢定；Wilcoxon 檢定；兩組比較", [
        "rank sum test", "rank-sum test", "wilcoxon rank sum",
    ]),
    ("Log-rank tests and weighting", "log-rank 檢定；加權；傾向分數加權", [
        "log-rank", "logrank", "inverse probability of treatment weighting", "coarsened exact matching",
    ]),
    ("Missing data", "缺失資料；未觀測共變數；不完整觀測", [
        "missing data", "not always observed", "missing covariates", "missing regressors",
    ]),
    ("Cox proportional hazards", "Cox 比例風險模型；比例風險迴歸", [
        "cox proportional hazards", "cox model", "proportional hazards model",
    ]),
    ("Sample size and power", "樣本數；檢定力；試驗設計", [
        "sample size", "statistical power", "power for", "power calculation",
    ]),
    ("Noninferiority and equivalence", "非劣性試驗；等效性試驗；非劣性界值", [
        "noninferiority", "non-inferiority", "equivalence trial", "equivalence testing",
    ]),
    ("Fairness and causal graphs", "公平性；有向無環圖；因果圖", [
        "fairness", "directed acyclic graph", "directed acyclic graphs", "dag",
    ]),
    ("Predictor selection", "預測因子；變數選擇；預測表現", [
        "good predictors", "significant variables", "predictor selection",
    ]),
    ("Competing risks", "競爭風險；次分布風險；多事件結局", [
        "competing risk", "competing risks", "intercurrent event",
    ]),
    ("Restricted mean survival time", "限制平均存活時間；限制平均失去時間", [
        "restricted mean survival time", "restricted mean time lost",
    ]),
    ("Nonproportional hazards", "非比例風險；比例風險假設", [
        "nonproportional hazards", "proportional hazards assumption",
    ]),
    ("C-index", "一致性指數；預後模型辨識力；concordance", [
        "c-index", "c index", "concordance index",
    ]),
    ("Concordance", "一致性；Kendall's tau；排序關聯", [
        "concordance", "kendall's tau", "kendall tau",
    ]),
    ("Long-term survival", "長期存活；持久療效；無治療存活；功能性治癒", [
        "long-term survival", "durable survival", "survival plateau", "survival plateaus",
        "treatment-free survival", "functional cure",
    ]),
    ("Current status data", "現況資料；每人只檢查一次；只知道檢查時是否已發病", [
        "current status", "current-status", "examined once", "single monitoring", "at one examination",
        "status at examination", "single scheduled sacrifice",
    ]),
    ("Interval censoring", "區間設限；兩次回診之間發病；只知道事件發生的時間區間", [
        "interval-censored", "interval censored", "between two events", "failure-time",
    ]),
    ("Survival analysis", "存活分析；事件時間；發病時間；設限資料", [
        "survival analysis", "failure time", "event-time", "censoring", "tumor incidence",
    ]),
    ("Semiparametric inference", "半參數推論；未知基線函數；效率界", [
        "semiparametric", "efficiency bound", "information bound", "one-step estimator",
    ]),
    ("Nonparametric inference", "無母數推論；NPMLE；單調估計", [
        "nonparametric", "maximum likelihood", "isotonic", "empirical distribution",
    ]),
    ("Regression models", "迴歸分析；共變數效果；比例勝算；比例風險", [
        "regression", "covariate", "proportional odds", "proportional hazards",
    ]),
    ("Binary outcomes", "二元結果；是否發病；二元反應", [
        "binary", "occurred", "incidence", "prevalence",
    ]),
]

# The first matching rule supplies the primary browsing folder. New rules can be
# added as the catalog expands into other research areas and observation schemes.
DATA_TYPE_RULES = [
    ("Rank-sum tests", ["rank sum test", "rank-sum test", "wilcoxon rank sum"]),
    ("Log-rank tests and weighting", ["log-rank", "logrank", "inverse probability of treatment weighting", "coarsened exact matching"]),
    ("Missing covariates", ["missing data", "not always observed", "missing covariates", "missing regressors"]),
    ("Cox proportional hazards", ["cox proportional hazards", "cox model", "proportional hazards model"]),
    ("Sample size and power", ["sample size", "statistical power", "power for", "power calculation"]),
    ("Noninferiority and equivalence trials", ["noninferiority", "non-inferiority", "equivalence trial", "equivalence testing"]),
    ("Causal fairness modeling", ["fairness", "directed acyclic graph", "directed acyclic graphs"]),
    ("Predictor selection", ["good predictors", "significant variables", "predictor selection"]),
    ("Prognostic model evaluation", ["c-index", "c index", "concordance", "kendall's tau", "kendall tau", "prognostic models", "predictive accuracy"]),
    ("Competing risks", ["competing risk", "competing risks", "intercurrent event"]),
    ("Restricted mean survival time", ["restricted mean survival time", "restricted mean time lost"]),
    ("Nonproportional hazards", ["nonproportional hazards", "proportional hazards assumption"]),
    ("Clinical trials", ["randomized", "randomised", "clinical trial", "treatment trial", "therapy trial", "phase 3 trial"]),
    ("Treatment-effect estimation", ["treatment effect", "treatment effects"]),
    ("Clinical trial design", ["clinical trial", "trial design", "trial designs"]),
    ("Current status data", ["current status", "current-status", "examined once", "single monitoring", "at one examination", "single scheduled sacrifice"]),
    ("Interval-censored data", ["interval-censored", "interval censored", "between two events"]),
    ("Tumor-incidence data", ["tumor incidence", "tumorigenicity", "carcinogenesis"]),
    ("Correlated binary outcomes", ["correlated binary", "two eyes"]),
    ("Binary response data", ["binary response", "binary choice"]),
    ("Binary characteristic data", ["binary characteristic", "binary data"]),
    ("Threshold / incomplete-information data", ["above or below a threshold", "incomplete information"]),
    ("Censored event-time data", [
        "censoring", "censored data", "censored survival", "survival time",
        "failure time", "event-time", "time-to-event", "time to event",
        "kaplan-meier", "kaplan–meier",
    ]),
]


def infer_topics(record):
    corpus = " ".join(str(value) for value in record.values()).lower()
    tags = []
    for english, chinese, terms in TOPIC_RULES:
        if any(term in corpus for term in terms):
            tags.append({"english": english, "chinese": chinese})
    return tags


def infer_data_type(record):
    corpus = " ".join(str(value) for value in record.values()).lower()
    title = record.get("title", "").casefold()
    if title.startswith("mixture cure model methodology in survival analysis:"):
        return "Review"
    if "insufficient follow-up" in title and re.search(r"\bcure\b", title):
        return "Insufficient follow-up (mixture cure models)"
    if re.search(r"clustered right[- ]censored", title):
        return "Clustered right-censored data"
    for label, terms in DATA_TYPE_RULES:
        if any(term in corpus for term in terms):
            return label
    # Clinical reviews and outcome perspectives are not statistical data sets.
    # Give them a reader-facing record type instead of the generic fallback.
    if record.get("area") == "Clinical oncology":
        return "Clinical review / outcome perspective"
    if str(record.get("area", "")).startswith("Clinical "):
        return "Clinical evidence / review"
    return "Other / not yet classified"


def infer_primary_category(paper):
    """Choose one reader-facing research topic; data types remain cross-search tags."""
    corpus = " ".join(str(value) for value in paper.values()).lower()
    topics = {topic["english"] for topic in paper.get("topics", [])}
    authors = {name.strip().casefold() for name in paper["authors"].split(",")}
    if {"ting ye", "jun shao"} <= authors:
        return "Ye and Shao"
    if "strawderman" in paper["authors"].lower():
        return "Strawderman's papers"
    if "tsiatis" in paper["authors"].lower():
        return "Tsiatis and collaborators"
    if "van keilegom" in paper["authors"].lower():
        return "Ingrid Van Keilegom and collaborators"
    if (
        re.search(r"(?:two|2)[ -]sample", corpus)
        and paper["dataType"] == "Censored event-time data"
        and paper["area"] in {"Statistical methodology", "Survival analysis"}
    ):
        return "Two-sample inference with censored data"
    if any(term in corpus for term in ["cure model", "cured subpopulation", "proportion of immunes"]):
        return "Cure models and long-term survival"
    if "recurrent event" in corpus:
        return "Recurrent-event methods"
    if any(term in corpus for term in ["prognostic classification", "time-dependent roc", "brier score", "random survival forest"]):
        return "Survival prediction and model assessment"
    if "censor" in corpus and "extreme" in corpus:
        return "Censored extremes"
    if topics & {"C-index", "Concordance"}:
        return "Prognostic model evaluation"
    if "Missing data" in topics:
        return "Missing-data methods"
    if "Competing risks" in topics:
        return "Competing risks"
    if "Noninferiority and equivalence" in topics:
        return "Noninferiority and equivalence trials"
    if "Sample size and power" in topics:
        return "Sample size and power for survival trials"
    if "Restricted mean survival time" in topics or "treatment effect" in corpus:
        return "Treatment effects in survival studies"
    if "Nonproportional hazards" in topics:
        return "Nonproportional hazards"
    if "Log-rank tests and weighting" in topics:
        return "Log-rank tests and weighting"
    if "current status" in corpus:
        return "Current-status data methods"
    if "interval-censored" in corpus or "interval censored" in corpus:
        return "Interval-censored data methods"
    if "regression" in corpus and any(term in corpus for term in ["survival", "censored", "event-time", "failure time"]):
        return "Regression models for survival data"
    if any(term in corpus for term in ["censored", "kaplan-meier", "kaplan–meier", "survival time"]):
        return "Censoring and survival-data methods"
    if paper["dataType"] == "Tumor-incidence data":
        return "Tumor-incidence data methods"
    if paper["area"] == "Clinical trial design":
        return "Clinical trial design and analysis"
    if paper["area"] in {"Clinical oncology", "Clinical infectious diseases"}:
        return paper["area"]
    if paper["area"] == "Nonparametric inference":
        return "Nonparametric methods"
    if paper["area"] == "Semiparametric inference":
        return "Semiparametric methods"
    return paper["area"]


def clean_year(value):
    match = re.search(r"(?:19|20)\d{2}", str(value))
    return int(match.group(0)) if match else 9999


def main():
    if len(sys.argv) not in (2, 3):
        raise SystemExit("Usage: python3 scripts/import_catalog.py INPUT.xlsx [OUTPUT.js]")
    rows = read_sheet(Path(sys.argv[1]))
    if not rows:
        raise SystemExit("The workbook is empty.")
    headers = rows[0]
    required = ["Article title", "Authors", "Journal (year)", "Article link", "Brief summary", "Research area", "Year"]
    missing = [name for name in required if name not in headers]
    if missing:
        raise SystemExit("Missing required column(s): " + ", ".join(missing))

    catalog = []
    for row in rows[1:]:
        if not any(row):
            continue
        raw = {header: row[index] if index < len(row) else "" for index, header in enumerate(headers)}
        paper = {
            "id": raw.get("ID") or str(len(catalog) + 1),
            "title": raw["Article title"],
            "authors": raw["Authors"],
            "journal": raw["Journal (year)"],
            "url": raw["Article link"],
            "summary": raw["Brief summary"],
            "area": raw["Research area"] or "Uncategorized",
            "year": clean_year(raw["Year"] or raw["Journal (year)"]),
        }
        paper["topics"] = infer_topics(paper)
        paper["dataType"] = infer_data_type(paper)
        # Survival analysis is the catalog's broad subject, not a useful
        # browsing bucket. Surface the specific observation scheme or method
        # under a shared methodology collection instead.
        if paper["area"] == "Survival analysis":
            paper["area"] = "Statistical methodology"
        # Keep C-index and concordance papers together as one methodological
        # collection, regardless of their clinical or survival-analysis origin.
        if any(topic["english"] in {"C-index", "Concordance"} for topic in paper["topics"]):
            paper["area"] = "Prognostic model evaluation"
            paper["dataType"] = "C-index and concordance"
        paper["primaryCategory"] = infer_primary_category(paper)
        if (
            paper["area"] in {"Causal inference", "Causal inference — Chien-Lin Su"}
            and "chien-lin su" in paper["authors"].casefold()
        ):
            paper["primaryCategory"] = "Causal inference"
            paper["collectionSection"] = "Chien-Lin Su and collaborators"
        catalog.append(paper)

    # Curated reference sets can supplement an Excel catalogue.  Keeping these
    # records in their own file means later spreadsheet imports never erase them.
    supplement_path = Path(__file__).with_name("supplemental_papers.json")
    if supplement_path.exists():
        supplemental = json.loads(supplement_path.read_text(encoding="utf-8"))
        known_titles = {paper["title"].strip().lower() for paper in catalog}
        known_ids = {str(paper["id"]) for paper in catalog}
        for paper in supplemental:
            if paper["title"].strip().lower() in known_titles or str(paper["id"]) in known_ids:
                continue
            paper["year"] = clean_year(paper.get("year") or paper.get("journal", ""))
            paper.setdefault("area", paper.get("primaryCategory", "Uncategorized"))
            paper.setdefault("topics", infer_topics(paper))
            paper.setdefault("dataType", infer_data_type(paper))
            paper.setdefault("primaryCategory", infer_primary_category(paper))
            catalog.append(paper)

    payload = "window.PAPER_CATALOG = " + json.dumps(catalog, ensure_ascii=False, indent=2) + ";\n"
    output = Path(sys.argv[2]) if len(sys.argv) == 3 else Path("data.js")
    output.write_text(payload, encoding="utf-8")
    print(f"Wrote {len(catalog)} papers to {output}")


if __name__ == "__main__":
    main()
