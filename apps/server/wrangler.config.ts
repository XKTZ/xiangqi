/**
 * 类型化的 wrangler 配置。scripts/dev.ts 与 scripts/cloud.ts 用它生成 apps/server/wrangler.json（不入库），
 * 开发者不需要手写或理解 wrangler 配置。
 */
export interface WranglerOptions {
  readonly name: string;
  readonly d1DatabaseId: string;
  readonly idleDays: number;
  readonly customDomain?: string | undefined;
}

export interface WranglerConfig {
  readonly name: string;
  readonly main: string;
  readonly compatibility_date: string;
  readonly assets: {
    readonly directory: string;
    readonly binding: string;
    readonly not_found_handling: 'single-page-application';
    readonly run_worker_first: readonly string[];
  };
  readonly d1_databases: readonly {
    readonly binding: string;
    readonly database_name: string;
    readonly database_id: string;
  }[];
  readonly durable_objects: { readonly bindings: readonly { readonly name: string; readonly class_name: string }[] };
  readonly migrations: readonly { readonly tag: string; readonly new_sqlite_classes: readonly string[] }[];
  readonly vars: Readonly<Record<string, string>>;
  readonly observability: { readonly enabled: boolean };
  readonly workers_dev: boolean;
  readonly routes?: readonly { readonly pattern: string; readonly custom_domain: true }[];
}

export function wranglerConfig(options: WranglerOptions): WranglerConfig {
  return {
    name: options.name,
    main: 'src/index.ts',
    compatibility_date: '2026-11-01',
    assets: {
      directory: '../web/dist',
      binding: 'ASSETS',
      not_found_handling: 'single-page-application',
      run_worker_first: ['/api/*'],
    },
    d1_databases: [
      {
        binding: 'DB',
        database_name: options.name,
        database_id: options.d1DatabaseId,
      },
    ],
    durable_objects: { bindings: [{ name: 'ROOM', class_name: 'RoomDO' }] },
    migrations: [{ tag: 'v1', new_sqlite_classes: ['RoomDO'] }],
    vars: { IDLE_DAYS: String(options.idleDays) },
    observability: { enabled: true },
    workers_dev: true,
    ...(options.customDomain ? { routes: [{ pattern: options.customDomain, custom_domain: true as const }] } : {}),
  };
}
