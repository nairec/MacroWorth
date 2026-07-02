from typing import Any

from schemas.stock import STOCK_CRITICAL_FIELDS, StockFieldMeta


ETF_TICKER_MESSAGE = (
    "Este ticker corresponde a un ETF. Usa la página Analizar Fondo para ETFs cotizados."
)

MUTUAL_FUND_MESSAGE = (
    "Este producto es un fondo mutuo, no una acción cotizada."
)

NOT_FOUND_MESSAGE = (
    "No se encontraron datos de mercado para este ticker. "
    "Comprueba el símbolo y la bolsa (p. ej. AAPL, SAP.DE)."
)

NOT_EQUITY_MESSAGE = (
    "El ticker resuelto no es una acción cotizada."
)


def flatten_api_fields(api_fields: dict[str, StockFieldMeta]) -> dict[str, Any]:
    flat: dict[str, Any] = {}
    for key, meta in api_fields.items():
        value = meta.get("value")
        if value is not None and value != "" and value != [] and value != {}:
            flat[key] = value
    return flat


def quote_type_from_api(api_fields: dict[str, StockFieldMeta]) -> str | None:
    meta = api_fields.get("quote_type")
    if meta and meta.get("value"):
        return str(meta["value"]).upper()
    return None


def get_eligibility_block_reason(
    identity: dict[str, Any],
    api_fields: dict[str, StockFieldMeta],
) -> str | None:
    quote_type = quote_type_from_api(api_fields) or (identity.get("quote_type") or "").upper()

    if quote_type == "ETF":
        return ETF_TICKER_MESSAGE
    if quote_type == "MUTUALFUND":
        return MUTUAL_FUND_MESSAGE

    flat = flatten_api_fields(api_fields)
    if not flat.get("company_name") and not flat.get("ticker"):
        return NOT_FOUND_MESSAGE

    if quote_type and quote_type not in ("EQUITY", ""):
        if not flat.get("market_cap_millions") and not flat.get("price_earnings_ratio"):
            return NOT_EQUITY_MESSAGE

    if not flat:
        return NOT_FOUND_MESSAGE

    return None


def get_missing_api_fields(flat_data: dict[str, Any]) -> list[str]:
    missing: list[str] = []
    for field in STOCK_CRITICAL_FIELDS:
        value = flat_data.get(field)
        if value is None or value == "" or value == [] or value == {}:
            missing.append(field)
    return missing
