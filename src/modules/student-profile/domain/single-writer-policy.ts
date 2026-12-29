export const SIMPES_CORE_SOURCE = "simpes-core";

export const isReadOnlyExternalRecord = (sourceApp: string): boolean => {
  return sourceApp !== SIMPES_CORE_SOURCE;
};

export const canMutateRecordInSimpesCore = (sourceApp: string): boolean => {
  return sourceApp === SIMPES_CORE_SOURCE;
};

export const getSourceAppDisplayLabel = (sourceApp: string): string => {
  const labels: Record<string, string> = {
    "simpes-core": "SIMPES Core",
    "app-msgc-bk": "MSGC BK Lokal",
    "app-kurikulum": "Aplikasi Wakasek Kurikulum",
    "app-kesiswaan": "Aplikasi Wakasek Kesiswaan",
  };
  return labels[sourceApp] ?? sourceApp;
};
