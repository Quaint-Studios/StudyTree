import type { User, Session } from 'better-auth';
import type { Role } from '#lib/domain/auth/index.ts';
import type { FamilySettings, ParentalConsentSummary } from '#lib/domain/family/index.ts';
import type { ControlUserProfile } from '#lib/server/auth/profile.ts';
import type { TenantDb } from '#lib/server/db/tenant/router.ts';
import type { ResolveActiveLearnerContextResult } from '#lib/server/family/session.ts';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    interface Locals {
      user?: User;
      session?: Session;
      roles: readonly Role[];
      getExistingTenantDb?: (userId: string) => Promise<TenantDb | null>;
      getOrProvisionTenantDb?: (userId: string) => Promise<TenantDb>;
      getTenantDb?: (userId: string) => Promise<TenantDb>;
      evictTenantDb?: (userId: string) => void;
      getUserProfile?: (userId?: string) => Promise<ControlUserProfile | null>;
      evictUserProfile?: (userId?: string) => void;
      getParentalConsent?: (userId?: string) => Promise<ParentalConsentSummary>;
      getActiveLearnerContext?: () => Promise<ResolveActiveLearnerContextResult>;
      getFamilySettings?: (userId?: string) => Promise<FamilySettings>;
      invalidateFamilyRequestCache?: () => void;
    }

    // interface Error {}
    // interface PageData {}
    // interface PageState {}
  }
}

export {};
