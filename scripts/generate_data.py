#!/usr/bin/env python3
"""Generate deterministic synthetic portfolio data for the capacity star schema."""

from __future__ import annotations

import json
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "synthetic"
SEED = 42
FACT_ROWS = 5000
START = date(2026, 3, 2)
DAYS = 28
HOUR_GROUPS = (
    (0, "00:00-02:59", 1),
    (3, "03:00-05:59", 2),
    (6, "06:00-08:59", 3),
    (9, "09:00-11:59", 4),
    (12, "12:00-14:59", 5),
    (15, "15:00-17:59", 6),
    (18, "18:00-20:59", 7),
    (21, "21:00-23:59", 8),
)
WORKLOADS = (
    "Query and read",
    "Refresh and data processing",
    "Pipeline and notebook compute",
    "Data movement and export",
    "Real-time and event processing",
    "Other",
)
OPERATIONS = {
    "Interactive": (
        "SQL endpoint query",
        "Warehouse query",
        "Report view",
        "Dataset refresh",
    ),
    "Background": (
        "Notebook pipeline run",
        "Dataflow refresh",
        "Scheduled dataset refresh",
        "Warehouse maintenance",
    ),
}
ITEM_KINDS = ("Dataset", "Lakehouse", "Warehouse", "Notebook", "Report", "Pipeline")


def hour_group(hour: int) -> tuple[str, int]:
    for start, label, sort in HOUR_GROUPS:
        if start <= hour <= start + 2:
            return label, sort
    raise ValueError(hour)


def write(name: str, rows: list[dict]) -> None:
    (OUT / name).write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")


def build() -> dict[str, list[dict]]:
    rng = Random(SEED)
    dates = [START + timedelta(days=offset) for offset in range(DAYS)]
    latest = dates[-1]

    capacities = [
        {
            "Capacity Id": f"CAP-{index:02d}",
            "Capacity name": f"Capacity {index}",
            "SKU": sku,
        }
        for index, sku in enumerate(("F2", "F8", "F16"), start=1)
    ]
    workspaces = []
    for index in range(1, 16):
        capacity = capacities[(index - 1) // 5]
        workspaces.append(
            {
                "Workspace Id": f"WS-{index:02d}",
                "Workspace name": f"Workspace {index:02d}",
                "Capacity Id": capacity["Capacity Id"],
            }
        )

    item_plan = [6, 6, 5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 3]
    items = []
    item_number = 1
    for workspace, count in zip(workspaces, item_plan):
        for _ in range(count):
            kind = ITEM_KINDS[(item_number - 1) % len(ITEM_KINDS)]
            items.append(
                {
                    "Item Id": f"ITEM-{item_number:03d}",
                    "Item name": f"{kind} {item_number:03d}",
                    "Item kind": kind,
                    "Workspace Id": workspace["Workspace Id"],
                    "Capacity Id": workspace["Capacity Id"],
                    "Item URL": f"https://example.invalid/items/{item_number:03d}",
                }
            )
            item_number += 1

    users = []
    for index in range(1, 101):
        users.append(
            {
                "TimepointUserKey": index,
                "User": f"user{index:03d}@example.invalid",
                "IT User Group": "Platform" if index % 8 == 0 else "Business",
                "Is External User Display": "External" if index % 17 == 0 else "Internal",
            }
        )

    items_by_workspace: dict[str, list[dict]] = {}
    for item in items:
        items_by_workspace.setdefault(item["Workspace Id"], []).append(item)

    memberships = []
    workspaces_by_user = {u["TimepointUserKey"]: [] for u in users}
    shuffled = users.copy()
    rng.shuffle(shuffled)
    membership_plan = [28, 16, 5, 22, 9, 24, 13, 7, 18, 4, 26, 14, 6, 5, 3]
    cursor = 0
    item_audience = {}
    for workspace, count in zip(workspaces, membership_plan):
        wid = workspace["Workspace Id"]
        members = [shuffled[(cursor + i) % len(users)] for i in range(count)]
        cursor += count
        for user in members:
            key = user["TimepointUserKey"]
            workspaces_by_user[key].append(wid)
            memberships.append({
                "Workspace Id": wid, "User Principal Name": user["User"],
                "Principal Type": "User", "Role": "Admin" if key % 11 == 0 else "Member",
                "Source": "Direct",
            })
        for i, item in enumerate(items_by_workspace[wid]):
            ratio = (1, .60, .25, .80, .40, .15)[i % 6]
            audience = rng.sample(members, max(1, round(count * ratio)))
            item_audience[item["Item Id"]] = {u["TimepointUserKey"] for u in audience}

    calendar = []
    for current in dates:
        calendar.append(
            {
                "Date": current.isoformat(),
                "Year": current.year,
                "Quarter": f"Q{((current.month - 1) // 3) + 1}",
                "Month": current.month,
                "MonthFullName": current.strftime("%B"),
                "WeekNumber": current.isocalendar().week,
                "Year Quarter": f"{current.year}-Q{((current.month - 1) // 3) + 1}",
                "Day Name": current.strftime("%A"),
                "Day Sort": current.isoweekday(),
                "Date Format": current.strftime("%d %b"),
            }
        )

    parameters = [{"X Days Parameter": value} for value in (1, 7, 14)]
    bridge = []
    for parameter in parameters:
        lookback = parameter["X Days Parameter"]
        window_start = latest - timedelta(days=lookback - 1)
        for current in dates:
            if window_start <= current <= latest:
                bridge.append({"X Days Parameter": lookback, "Bridge Date": current.isoformat()})

    workspace_weight = {row["Workspace Id"]: max(1, 16 - int(row["Workspace Id"][-2:])) for row in workspaces}
    user_weight = [max(1, 40 - (user["TimepointUserKey"] % 37)) for user in users]
    date_weight = [3 if current.weekday() < 5 else 1 for current in dates]
    facts = []
    for row_number in range(1, FACT_ROWS + 1):
        if row_number <= 100:
            user = users[row_number - 1]
            current = dates[(row_number - 1) % DAYS]
            utilization = "Interactive" if row_number % 2 else "Background"
        elif row_number <= 150:
            item = items[row_number - 101]
            members = [
                candidate
                for candidate in users
                if candidate["TimepointUserKey"] in item_audience[item["Item Id"]]
            ]
            user = members[(row_number - 101) % len(members)]
            current = dates[(row_number - 1) % DAYS]
            utilization = "Interactive" if row_number % 2 else "Background"
        else:
            user = rng.choices(users, weights=user_weight, k=1)[0]
            item = None
            current = rng.choices(dates, weights=date_weight, k=1)[0]
            utilization = rng.choices(("Interactive", "Background"), weights=(4, 1), k=1)[0]
        if row_number <= 100:
            workspace_id = workspaces_by_user[user["TimepointUserKey"]][0]
            item = items_by_workspace[workspace_id][0]
        elif row_number <= 150:
            workspace_id = item["Workspace Id"]
        else:
            chosen = workspaces_by_user[user["TimepointUserKey"]]
            workspace_id = rng.choices(chosen, weights=[workspace_weight[value] for value in chosen], k=1)[0]
            item = rng.choice([i for i in items_by_workspace[workspace_id]
                               if user["TimepointUserKey"] in item_audience[i["Item Id"]]])
        hour_start = rng.choices([group[0] for group in HOUR_GROUPS], weights=(1, 1, 2, 8, 9, 7, 3, 1), k=1)[0]
        hour = hour_start + rng.randrange(3)
        label, sort = hour_group(hour)
        duration = rng.randint(1, 90) if utilization == "Interactive" else rng.randint(30, 1800)
        cu = round(duration * rng.uniform(0.4, 6.0), 2)
        started = datetime(current.year, current.month, current.day, hour, rng.randrange(60), rng.randrange(60))
        status = rng.choices(("Success", "Failed", "Cancelled"), weights=(18, 1, 1), k=1)[0]
        facts.append(
            {
                "Operation Id": f"OP-{row_number:05d}",
                "Item": item["Item Id"],
                "TimepointUserKey": user["TimepointUserKey"],
                "Date Key": current.isoformat(),
                "Operation start time": started.isoformat(timespec="seconds"),
                "Operation end time": (started + timedelta(seconds=duration)).isoformat(timespec="seconds"),
                "Status": status,
                "Operation": rng.choice(OPERATIONS[utilization]),
                "Duration (s)": duration,
                "Total CU (s)": cu,
                "Timepoint CU (s)": round(cu / 24, 2),
                "Hour": hour,
                "Hour Group": label,
                "Hour Group Sort": sort,
                "Utilization Type": utilization,
                "Workload Category": rng.choice(WORKLOADS),
                "Day Name": current.strftime("%A"),
                "Day Sort": current.isoweekday(),
            }
        )

    return {
        "capacities.json": capacities,
        "workspaces.json": workspaces,
        "items.json": items,
        "timepoint_users.json": users,
        "workspace_users.json": memberships,
        "calendar.json": calendar,
        "x_days_parameter.json": parameters,
        "x_days_date_bridge.json": bridge,
        "timepoint_interactive.json": facts,
    }


def validate(tables: dict[str, list[dict]]) -> None:
    capacities = {row["Capacity Id"] for row in tables["capacities.json"]}
    workspaces = {row["Workspace Id"]: row for row in tables["workspaces.json"]}
    items = {row["Item Id"]: row for row in tables["items.json"]}
    users = {row["TimepointUserKey"]: row for row in tables["timepoint_users.json"]}
    principals = {row["User"] for row in tables["timepoint_users.json"]}
    dates = {row["Date"] for row in tables["calendar.json"]}
    parameters = {row["X Days Parameter"] for row in tables["x_days_parameter.json"]}
    expected = {
        "capacities.json": 3,
        "workspaces.json": 15,
        "items.json": 50,
        "timepoint_users.json": 100,
        "calendar.json": DAYS,
        "timepoint_interactive.json": FACT_ROWS,
    }
    for name, count in expected.items():
        if len(tables[name]) != count:
            raise SystemExit(f"{name} expected {count}, found {len(tables[name])}")
    if len(capacities) != 3 or len(workspaces) != 15 or len(items) != 50 or len(users) != 100:
        raise SystemExit("dimension keys are not unique")
    if sum(1 for _ in tables["items.json"]) != 50:
        raise SystemExit("item count is invalid")
    for row in tables["workspaces.json"]:
        if row["Capacity Id"] not in capacities:
            raise SystemExit("workspace capacity foreign key is invalid")
    for row in tables["items.json"]:
        workspace = workspaces.get(row["Workspace Id"])
        if workspace is None or workspace["Capacity Id"] != row["Capacity Id"]:
            raise SystemExit("item foreign key is invalid")
    for row in tables["workspace_users.json"]:
        if row["Workspace Id"] not in workspaces or row["User Principal Name"] not in principals:
            raise SystemExit("workspace user foreign key is invalid")
    types = Counter()
    fact_dates = set()
    for row in tables["timepoint_interactive.json"]:
        if row["Item"] not in items or row["TimepointUserKey"] not in users or row["Date Key"] not in dates:
            raise SystemExit("fact foreign key is invalid")
        types[row["Utilization Type"]] += 1
        fact_dates.add(row["Date Key"])
    if set(types) != {"Interactive", "Background"} or min(types.values()) == 0 or len(fact_dates) != DAYS:
        raise SystemExit("fact coverage is incomplete")
    for row in tables["x_days_date_bridge.json"]:
        if row["Bridge Date"] not in dates or row["X Days Parameter"] not in parameters:
            raise SystemExit("date bridge foreign key is invalid")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    tables = build()
    validate(tables)
    for name, rows in tables.items():
        write(name, rows)
    for name, rows in tables.items():
        print(f"{name} {len(rows)}")


if __name__ == "__main__":
    main()
