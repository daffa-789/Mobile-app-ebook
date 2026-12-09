export {};

declare global {
  interface Error {
    code?: string;
    extra?: Record<string, unknown>;
    network?: boolean;
    schemaMissing?: boolean;
    status?: number;
    statusCode?: number;
    timeout?: boolean;
  }
}
