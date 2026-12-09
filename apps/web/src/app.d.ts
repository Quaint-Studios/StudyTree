import type { User, Session } from 'better-auth';
import type { Role } from '#lib/domain/auth/index.ts';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    interface Locals {
      user?: User;
      session?: Session;
      roles: readonly Role[];
    }

    // interface Error {}
    // interface PageData {}
    // interface PageState {}
  }
}

export {};
