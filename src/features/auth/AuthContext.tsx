import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/integrations/supabase/client'
import type { AppRole, OrgMember, Organization, Profile } from '@/types/database'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  memberships: OrgMember[]
  activeOrg: Organization | null
  activeRole: AppRole | null
  isLoading: boolean
  setActiveOrgId: (orgId: string) => void
  refreshAuth: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const ACTIVE_ORG_STORAGE_KEY = 'nexora_active_org_id'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [memberships, setMemberships] = useState<OrgMember[]>([])
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(() =>
    localStorage.getItem(ACTIVE_ORG_STORAGE_KEY)
  )
  const [isLoading, setIsLoading] = useState(true)

  const loadUserContext = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null)
      setMemberships([])
      setIsLoading(false)
      return
    }

    try {
      const [{ data: profileData }, { data: memberData }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle(),
        supabase
          .from('org_members')
          .select('*, organization:organizations(*)')
          .eq('user_id', currentUser.id)
          .eq('is_active', true)
          .is('deleted_at', null),
      ])

      setProfile((profileData as Profile) ?? null)
      const validMemberships = ((memberData as OrgMember[]) ?? []).filter(
        (m) => m.organization && !m.organization.deleted_at
      )
      setMemberships(validMemberships)

      if (validMemberships.length > 0) {
        const storedId = localStorage.getItem(ACTIVE_ORG_STORAGE_KEY)
        const hasStored = validMemberships.some((m) => m.org_id === storedId)
        const nextOrgId = hasStored ? storedId! : validMemberships[0].org_id
        setActiveOrgIdState(nextOrgId)
        localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, nextOrgId)
      } else {
        setActiveOrgIdState(null)
        localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY)
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession)
      setUser(initialSession?.user ?? null)
      loadUserContext(initialSession?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      loadUserContext(nextSession?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [loadUserContext])

  const setActiveOrgId = useCallback((orgId: string) => {
    setActiveOrgIdState(orgId)
    localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId)
  }, [])

  const refreshAuth = useCallback(async () => {
    setIsLoading(true)
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser()
    await loadUserContext(currentUser)
  }, [loadUserContext])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY)
  }, [])

  const activeMembership = memberships.find((m) => m.org_id === activeOrgId) ?? null

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        memberships,
        activeOrg: activeMembership?.organization ?? null,
        activeRole: activeMembership?.role ?? null,
        isLoading,
        setActiveOrgId,
        refreshAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
