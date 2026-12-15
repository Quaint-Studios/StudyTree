import type { User, Session } from 'better-auth';
import type { Role } from '#lib/domain/auth/index.ts';
import type { TenantDb } from '#lib/server/db/tenant/router.ts';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    interface Locals {
      user?: User;
      session?: Session;
      roles: readonly Role[];
      getTenantDb?: (userId: string) => Promise<TenantDb>;
      evictTenantDb?: (userId: string) => void;
    }

    // interface Error {}
    // interface PageData {}
    // interface PageState {}
  }
}

export {};
