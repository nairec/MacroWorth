export type AnalysisType = "STOCK" | "FUND" | "COMPARISON";

export type AnalysisSummary = {
  id: string;
  analysis_type: AnalysisType;
  title: string;
  input_key: string;
  status: boolean;
  created_at: string;
  updated_at: string;
};

export type AnalysisListResponse = {
  items: AnalysisSummary[];
  total: number;
};

export type AnalysisDetail = AnalysisSummary & {
  payload: Record<string, unknown>;
};

export function getAnalysisTypeLabel(type: AnalysisType): string {
  switch (type) {
    case "STOCK":
      return "Stock";
    case "FUND":
      return "Fund";
    case "COMPARISON":
      return "Comparison";
    default:
      return type;
  }
}

export function getAnalysisHref(item: AnalysisSummary): string {
  switch (item.analysis_type) {
    case "STOCK":
      return `/analizar/accion?history_id=${item.id}`;
    case "FUND":
      return `/analizar/fondo?history_id=${item.id}`;
    case "COMPARISON":
      return `/comparar?history_id=${item.id}`;
    default:
      return "/historial";
  }
}

export function formatAnalysisDate(isoDate: string): string {
  return new Date(isoDate).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
