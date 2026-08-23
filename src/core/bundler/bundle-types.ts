export interface BundleOptions {
  detailLevel?: 'low' | 'medium' | 'high';
  includeGit?: boolean;
  includeAst?: boolean;
  includeGraph?: boolean;
  includeTree?: boolean;
  maxFiles?: number;
}
