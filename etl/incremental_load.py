"""Sanitized reference for Fabric Warehouse loading strategies."""


def choose_load_strategy(
    *,
    fresh,
    expected_rows,
    actual_rows,
    unique_keys,
    valid_scope,
    target_overlap,
):
    if expected_rows != actual_rows:
        raise ValueError("Row count mismatch")

    if actual_rows == 0:
        return "SKIP_EMPTY"

    if not unique_keys:
        raise ValueError("Duplicate merge keys")

    if fresh and valid_scope and not target_overlap:
        return "DIRECT_COPY"

    return "STAGING_REPLACE"


def load_parquet(warehouse, path, expected_rows, strategy):
    if strategy == "SKIP_EMPTY":
        return 0

    if strategy == "DIRECT_COPY":
        try:
            return warehouse.direct_copy(path, expected_rows)
        except warehouse.TransientError:
            # Never blindly retry an uncertain direct append.
            strategy = "STAGING_REPLACE"

    if strategy != "STAGING_REPLACE":
        raise ValueError("Unsupported load strategy")

    # Requires a single writer per staging table.
    warehouse.truncate_staging()
    warehouse.copy_into_staging(path)
    warehouse.validate_staging(expected_rows)

    with warehouse.transaction() as tx:
        tx.delete_matching_keys()
        inserted = tx.insert_from_staging()

        if inserted != expected_rows:
            raise RuntimeError("Target row count mismatch")

    return inserted
