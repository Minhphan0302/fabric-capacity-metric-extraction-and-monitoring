"""Sanitized reference patterns for Fabric timepoint extraction."""

from datetime import datetime, timedelta


def timepoints_for_day(start, end):
    while start < end:
        yield start
        start += timedelta(seconds=30)


def validate_daily_completion(day, tracking):
    start = datetime.combine(day, datetime.min.time())
    end = start + timedelta(days=1)
    expected = set(timepoints_for_day(start, end))

    required = {"interactive", "background"}

    if set(tracking) != required:
        raise ValueError("Both operation streams are required")

    for stream, rows in tracking.items():
        loaded = {
            tp for tp, status in rows
            if status == "LOADED"
        }

        if len(rows) != 2880 or loaded != expected:
            raise RuntimeError(f"{stream}: incomplete extraction")

    return end - timedelta(seconds=30)


def recovery_plan(records):
    """Reuse successful extracts instead of querying DAX again."""
    files = set()

    for row in records:
        if row["status"] != "SUCCESS":
            continue

        if row["row_count"] > 0:
            if not row.get("parquet_path"):
                raise RuntimeError("Missing recovery file")
            files.add(row["parquet_path"])

    return sorted(files)
