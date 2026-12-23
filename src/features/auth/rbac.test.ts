import { describe, expect, it } from 'vitest'
import { ROLE_LABELS, type AppRole } from '@/types/database'

describe('Phase 1 RBAC Roles', () => {
  it('defines all 7 enterprise roles', () => {
    const expectedRoles: AppRole[] = [
      'super_admin',
      'admin',
      'sales_manager',
      'sales_executive',
      'support_agent',
      'finance',
      'viewer',
    ]

    expect(Object.keys(ROLE_LABELS)).toHaveLength(7)
    for (const role of expectedRoles) {
      expect(ROLE_LABELS[role]).toBeTruthy()
    }
  })
})
