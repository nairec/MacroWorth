from typing import Any

from schemas.fund import CRITICAL_FIELDS, FieldMeta

PHASE2_MESSAGE = (
    "Los fondos mutuos no cotizados no están soportados en esta fase. "
    "Solo se generan informes completos para ETFs cotizados (fase 1)."
)

NO_TICKER_MESSAGE = (
    "No se encontró un ticker cotizado para este identificador. "
    "El informe completo requiere un ETF listado en bolsa."
)

NOT_ETF_MESSAGE = (
    "El producto resuelto no es un ETF cotizado. "
    "Los fondos mutuos no cotizados llegarán en la fase 2."
)


def is_listed_etf_identity(identity: dict[str, Any]) -> bool:
    """Return True when OpenFIGI identity looks like a listed ETF, not an open-end fund."""
    security_type = (identity.get("security_type") or "").upper()
    fund_type = (identity.get("fund_type") or "").lower()

    if security_type in ("ETP", "ETF"):
        return bool(identity.get("ticker"))
    if "mutual" in fund_type:
        return False
    if "open-end" in security_type.lower():
        return False
    if not identity.get("ticker"):
        return False
    return fund_type == "etf" or security_type == "ETP"


def flatten_api_fields(api_fields: dict[str, FieldMeta]) -> dict[str, Any]:
    flat: dict[str, Any] = {}
    for key, meta in api_fields.items():
        value = meta.get("value")
        if value is not None and value != "" and value != [] and value != {}:
            flat[key] = value
    return flat


def api_quote_type_is_etf(api_fields: dict[str, FieldMeta]) -> bool:
    fund_type = api_fields.get("fund_type", {}).get("value")
    if fund_type is None:
        return True
    return str(fund_type).upper() == "ETF"


def get_eligibility_block_reason(
    identity: dict[str, Any],
    api_fields: dict[str, FieldMeta],
) -> str | None:
    if not is_listed_etf_identity(identity):
        fund_type = (identity.get("fund_type") or "").lower()
        security_type = (identity.get("security_type") or "").lower()
        if "mutual" in fund_type or "open-end" in security_type:
            return PHASE2_MESSAGE
        return NO_TICKER_MESSAGE

    if api_fields and not api_quote_type_is_etf(api_fields):
        return NOT_ETF_MESSAGE

    return None


def get_missing_api_fields(flat_data: dict[str, Any]) -> list[str]:
    missing: list[str] = []
    for field in CRITICAL_FIELDS:
        value = flat_data.get(field)
        if value is None or value == "" or value == [] or value == {}:
            missing.append(field)
    return missing
