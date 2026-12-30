'use client'

import WebsiteQuotesLink from '@/components/WebsiteQuotesLink'
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import AppHeader from '@/components/AppHeader'
import {
  canSeeSetupGuidance,
  getDashboardSetupCtas,
  getVisibleDashboardTools,
  isIncompleteOnboarding,
  ONBOARDING_PATH,
  readOnboardingGuidedDismissed,
  resolveOnboardingStep,
  type DashboardTool,
  type OnboardingStep,
} from '@/lib/onboarding'
import { resolveNavActor } from '@/lib/nav-actor'
import { useOrganizationContext } from '@/lib/organization-context'
import { fetchActorTeamContext } from '@/lib/roster-profile-link'
import {
  canAccessArea,
  hasOwnerOrAdminRole,
  resolveEffectivePermissions,
  shouldShowEquipmentNav,
  type MemberPermissionConfig,
} from '@/lib/team-permissions'
import { isOwnerOperatorSelected } from '@/lib/member-profile'
import { canRunRouteAnalysis, NO_TRACTOR_ANALYSIS_HINT } from '@/lib/analysis-readiness'
import type { MemberProfile, UserRole } from '@/types/member-profile'

/** Mobile-first contrast: stronger borders/text on small screens; softer from sm: up (matches permit-test / portal-assist). */
const buttonSecondaryClass =
  'inline-flex items-center gap-3 border border-gray-500 sm:border-gray-300 hover:bg-white px-6 py-4 rounded-md text-base font-semibold transition-all text-gray-900'
const buttonPrimaryClass =
  'group inline-flex items-center gap-3 bg-black hover:bg-gray-900 text-white px-8 py-4 rounded-md text-base font-semibold transition-all active:scale-[0.985]'
const mutedTextClass = 'text-gray-600 sm:text-gray-500'
const bodyTextClass = 'text-gray-700 sm:text-gray-600'
const cardClass = 'bg-white border border-gray-300 sm:border-gray-200 rounded-lg p-6'

function firstNameFromProfile(profile: MemberProfile | null, email?: string | null): string {
  const full = profile?.driver_full_name?.trim()
  if (full) {
    const first = full.split(/\s+/)[0]
    if (first) return first.charAt(0).toUpperCase() + first.slice(1)
  }
  if (email) {
    const prefix = email.split('@')[0] || ''
    // Prefer a clean first-name style over raw email local-part when possible
    const cleaned = prefix.replace(/[._+].*$/, '').replace(/\d+$/, '')
    if (cleaned.length >= 2) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase()
    }
    return prefix
  }
  return ''
}

export default function Dashboard() {
  const [user, setUser] = useState<any>(null)
  const [ownOrganizationId, setOwnOrganizationId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [recentRequests, setRecentRequests] = useState<any[]>([])
  const [navActor, setNavActor] = useState<{
    user_roles: UserRole[]
    is_primary_owner: boolean
    permissions: MemberPermissionConfig
  } | null>(null)
  const [membershipRows, setMembershipRows] = useState<
    Array<{
      organization_id?: string | null
      role?: string | null
      is_primary_owner?: boolean | null
      permissions?: unknown
      created_at?: string | null
    }>
  >([])
  const [profileSnapshot, setProfileSnapshot] = useState<MemberProfile | null>(null)
  const [teamMemberCount, setTeamMemberCount] = useState(1)
  const [hasEquipment, setHasEquipment] = useState(false)
  const [tractorCount, setTractorCount] = useState(0)
  const [guidedDismissed, setGuidedDismissed] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null)
  const router = useRouter()
  const { workspaceMode, activeOrganizationId } = useOrganizationContext(ownOrganizationId)

  /**
   * Authentication Guard (client-side) + Initial Data Load
   *
   * - Checks for a valid Supabase session on mount.
   * - Redirects unauthenticated users to /login immediately.
   * - Incomplete first-time onboarding → Welcome/profile (not Dashboard tools).
   * - Once authenticated, fetches the user's recent permit requests.
   * - Listens for auth changes (logout in another tab, token expiry, etc.).
   * - Keeps the page behind a loading state until auth is confirmed.
   * - Consistent protection pattern with /permit-test and other protected routes.
   */
  useEffect(() => {
    const supabase = createClient()
    let cancelled = false

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (cancelled) return

      if (!session) {
        router.push('/login')
        setLoading(false)
        return
      }

      setUser(session.user)
      setGuidedDismissed(readOnboardingGuidedDismissed(session.user.id))

      try {
        const { data: profile } = await supabase
          .from('member_profiles')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle()

        if (cancelled) return

        let linkedRoster = null
        let organizationMembership = null
        if (!profile?.organization_id) {
          const teamContext = await fetchActorTeamContext(
            supabase,
            session.user.id,
            session.user.email
          )
          linkedRoster = teamContext.linkedRoster
          organizationMembership = teamContext.organizationMembership
        }

        if (cancelled) return

        const incomplete = isIncompleteOnboarding({
          actorEmail: session.user.email,
          ownProfile: (profile as MemberProfile | null) ?? null,
          linkedRoster,
          organizationMembership,
        })

        if (incomplete) {
          // Stay on loading shell (no tools flash) while navigating to Welcome.
          router.replace(ONBOARDING_PATH)
          return
        }

        const typedProfile = (profile as MemberProfile | null) ?? null
        setProfileSnapshot(typedProfile)

        if (typedProfile?.organization_id) {
          setOwnOrganizationId(typedProfile.organization_id)
        }

        const { data: memberships } = await supabase
          .from('organization_memberships')
          .select('organization_id, role, is_primary_owner, permissions, created_at')
          .eq('user_id', session.user.id)
          .order('is_primary_owner', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(20)

        if (cancelled) return

        setMembershipRows(memberships ?? [])

        const resolved = resolveNavActor({
          profile: typedProfile
            ? {
                user_roles: typedProfile.user_roles,
                is_primary_owner: typedProfile.is_primary_owner,
                organization_id: typedProfile.organization_id,
              }
            : null,
          memberships: memberships ?? [],
          workspaceMode,
          activeOrganizationId,
        })

        setNavActor({
          user_roles: resolved.user_roles,
          is_primary_owner: resolved.is_primary_owner,
          permissions: resolved.permissions,
        })

        // ownOrganizationId is home only — never effective/active Service Mode org.
        // (Already set from typedProfile.organization_id above.)

        const setupActor = {
          user_roles: resolved.user_roles,
          is_primary_owner: resolved.is_primary_owner,
          permissions: resolved.permissions,
        }
        const canManageSetup = canSeeSetupGuidance(setupActor)

        // Soft setup metrics: home org only (not active Service Mode client).
        const orgId = typedProfile?.organization_id ?? null
        if (orgId && canManageSetup) {
          const [{ count: memberCount }, { count: equipCount }, { count: tractorRows }] = await Promise.all([
            supabase
              .from('member_profiles')
              .select('id', { count: 'exact', head: true })
              .eq('organization_id', orgId),
            supabase
              .from('equipment_profiles')
              .select('id', { count: 'exact', head: true })
              .eq('organization_id', orgId),
            supabase
              .from('equipment_profiles')
              .select('id', { count: 'exact', head: true })
              .eq('organization_id', orgId)
              .eq('type', 'tractor'),
          ])
          if (cancelled) return
          setTeamMemberCount(memberCount ?? 1)
          setHasEquipment((equipCount ?? 0) > 0)
          setTractorCount(tractorRows ?? 0)
        } else {
          setTeamMemberCount(1)
          setHasEquipment(false)
          let tractorQuery = supabase
            .from('equipment_profiles')
            .select('id', { count: 'exact', head: true })
            .eq('type', 'tractor')
          tractorQuery = orgId
            ? tractorQuery.eq('organization_id', orgId)
            : tractorQuery.eq('user_id', session.user.id)
          const { count: tractorRows } = await tractorQuery
          if (cancelled) return
          setTractorCount(tractorRows ?? 0)
        }

        // Fetch real recent requests (only after confirming the user is logged in)
        const canReadHistory = canAccessArea(
          'permit_agent',
          resolveEffectivePermissions(setupActor)
        )

        if (canReadHistory) {
          const { data: requests } = await supabase
            .from('permit_requests')
            .select('*')
            .eq('user_id', session.user.id)
            .order('created_at', { ascending: false })
            .limit(5)

          if (cancelled) return

          if (requests) {
            setRecentRequests(requests)
          }
        }

        // Only settle loading when we stay on Dashboard with data (no tools flash on redirect).
        if (!cancelled) setLoading(false)
      } catch (error) {
        console.warn('[dashboard] load failed', error)
        // Fail-closed: unknown onboarding/profile status → Welcome, not empty Dashboard shell.
        // Keep loading true so incomplete users never see a tools flash.
        if (!cancelled) {
          router.replace(ONBOARDING_PATH)
        }
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.push('/login')
      } else {
        setUser(session.user)
      }
    })

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount auth guard once; workspace recompute below
  }, [router])

  // Recompute nav actor when workspace / active carrier changes (service mode).
  useEffect(() => {
    if (!user?.id || loading) return

    const resolved = resolveNavActor({
      profile: profileSnapshot
        ? {
            user_roles: profileSnapshot.user_roles,
            is_primary_owner: profileSnapshot.is_primary_owner,
            organization_id: profileSnapshot.organization_id,
          }
        : null,
      memberships: membershipRows,
      workspaceMode,
      activeOrganizationId,
    })

    setNavActor({
      user_roles: resolved.user_roles,
      is_primary_owner: resolved.is_primary_owner,
      permissions: resolved.permissions,
    })
  }, [
    user?.id,
    loading,
    workspaceMode,
    activeOrganizationId,
    profileSnapshot,
    membershipRows,
  ])

  const onboardingStep: OnboardingStep = useMemo(
    () =>
      resolveOnboardingStep({
        incompleteOnboarding: false,
        ownProfile: profileSnapshot,
        teamMemberCount,
        hasEquipment,
        dismissedGuidedSteps: guidedDismissed,
        canManageSetup: canSeeSetupGuidance(navActor),
      }),
    [profileSnapshot, teamMemberCount, hasEquipment, guidedDismissed, navActor]
  )

  const tools: DashboardTool[] = useMemo(
    () =>
      getVisibleDashboardTools(navActor, {
        workspaceMode: workspaceMode === 'service' ? 'service' : 'carrier',
      }),
    [navActor, workspaceMode]
  )

  const setupCtas = useMemo(
    () =>
      getDashboardSetupCtas({
        step: onboardingStep,
        canManageTeam: navActor
          ? canAccessArea('profiles', resolveEffectivePermissions(navActor), { requireWrite: true }) ||
            hasOwnerOrAdminRole(navActor)
          : false,
        canManageEquipment: navActor ? shouldShowEquipmentNav(navActor) : false,
        preferEquipment: isOwnerOperatorSelected(navActor?.user_roles),
      }),
    [onboardingStep, navActor]
  )

  // Welcome CTAs: route analysis (+ carriers in service mode). Never promote
  // Equipment / History / Profile here — those live in AppHeader only.
  // Axle Optimizer: primary entry is Equipment for roles with equipment access.
  // Permit-only roles (e.g. Driver without equipment) keep axle as a secondary
  // welcome tool for discovery. Full `tools` still drives stats / recent.
  const hasEquipmentNav = shouldShowEquipmentNav(navActor)
  const welcomeTools = tools.filter((t) => {
    if (t.id === 'equipment' || t.id === 'history' || t.id === 'profile') return false
    // Owners/admins with Equipment: hide axle from dashboard CTAs.
    if (t.id === 'axle_optimizer' && hasEquipmentNav) return false
    return true
  })
  const primaryTool =
    welcomeTools.find((t) => t.id === 'permit_analysis') ??
    welcomeTools.find((t) => t.primary) ??
    welcomeTools[0]
  const secondaryTools = welcomeTools.filter((t) => t.id !== primaryTool?.id)
  const analysisHref = canRunRouteAnalysis({ tractorCount }) ? '/route-analysis' : '/equipment'

  const displayFirstName = firstNameFromProfile(profileSnapshot, user?.email)
  const mostRecentRequest = recentRequests[0] ?? null
  const totalPermitsAcrossRecent = recentRequests.reduce(
    (sum, req) => sum + (req.permit_required_states?.length || 0),
    0
  )

  // === Authentication Protection ===
  // Show a clean, branded loading state while verifying the user's session.
  // This prevents any flash of protected content and provides good UX.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          {/* TruckerOS brand mark */}
          <div className="w-14 h-14 bg-black rounded-lg flex items-center justify-center mx-auto mb-4 shadow-sm">
            <span className="text-white text-3xl font-bold tracking-tighter">M</span>
          </div>
          <p className="text-gray-700 font-semibold text-lg">Checking authentication...</p>
          <p className={`${mutedTextClass} text-sm mt-1`}>Please wait while we verify your session</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader user={user} activePage="dashboard" ownOrganizationId={ownOrganizationId} />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 sm:py-10 min-w-0">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">
            Welcome back{displayFirstName ? `, ${displayFirstName}` : ''}
          </h1>
          <p className={`${bodyTextClass} mt-1.5 text-[15px]`}>
            Get accurate, route-specific permit intelligence fast.
          </p>
        </div>

        <WebsiteQuotesLink userId={user?.id} />

        {/* Incomplete setup CTAs (role-gated, honors guided dismiss) */}
        {setupCtas.length > 0 && (
          <div className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-5">
            <h2 className="font-semibold text-amber-950 tracking-tight">Finish setting up</h2>
            <p className="text-sm text-amber-900/90 mt-1">
              Complete team invites or equipment so route analysis has accurate data.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {setupCtas.map((cta) => (
                <a
                  key={cta.href + cta.label}
                  href={cta.href}
                  className="inline-flex items-center gap-2 rounded-md border border-amber-400 sm:border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-950 hover:bg-amber-100 transition"
                >
                  {cta.label}
                  <span className="text-amber-800 sm:text-amber-700">→</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Primary CTA — role-filtered tools */}
        <div className="mb-10 flex flex-wrap gap-3">
          {primaryTool && (
            <a
              href={primaryTool.id === 'permit_analysis' ? analysisHref : primaryTool.href}
              className={buttonPrimaryClass}
            >
              <span>{primaryTool.label}</span>
              <span className="text-xl group-hover:translate-x-0.5 transition">→</span>
            </a>
          )}
          {secondaryTools.map((tool) => (
            <a
              key={tool.id}
              href={tool.href}
              className={buttonSecondaryClass}
            >
              {tool.label}
            </a>
          ))}
          {tools.length === 0 && (
            <p className={`text-sm ${bodyTextClass}`}>
              No tools available for your role yet.{' '}
              <a href="/profile" className="font-medium text-black underline underline-offset-2">
                Open Profile
              </a>
            </p>
          )}
        </div>

        {/* Single activity card — opens drawer with recent 5 + permits total */}
        {tools.some((t) => t.id === 'history' || t.id === 'permit_analysis') && (
          <div className="mb-10">
            <button
              type="button"
              onClick={() => {
                setSelectedRequest(null)
                setActivityOpen(true)
              }}
              className={`${cardClass} w-full text-left hover:border-gray-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={`text-sm ${mutedTextClass} mb-1`}>Recent activity</div>
                  {mostRecentRequest ? (
                    <>
                      <div className="text-lg font-semibold text-gray-900 tracking-tight truncate">
                        {mostRecentRequest.origin_city || '?'}, {mostRecentRequest.origin_state || '?'} →{' '}
                        {mostRecentRequest.destination_city || '?'}, {mostRecentRequest.destination_state || '?'}
                      </div>
                      <div className={`text-xs ${mutedTextClass} mt-1.5`}>
                        {recentRequests.length} recent · {totalPermitsAcrossRecent || 0} permits across those routes
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-lg font-semibold text-gray-900 tracking-tight">No analyses yet</div>
                      <div className={`text-xs ${mutedTextClass} mt-1.5`}>
                        Tap to open recent routes once you save an analysis
                      </div>
                    </>
                  )}
                </div>
                <span className="shrink-0 text-gray-400 text-xl leading-none mt-0.5" aria-hidden>
                  →
                </span>
              </div>
            </button>
          </div>
        )}
      </main>

      {/* Activity drawer — recent 5 + detail actions */}
      {activityOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close activity drawer"
            onClick={() => {
              setActivityOpen(false)
              setSelectedRequest(null)
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedRequest ? 'Analysis details' : 'Recent analyses'}
            className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-lg sm:rounded-lg shadow-xl max-h-[85vh] overflow-y-auto"
          >
            <div className="sticky top-0 bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-lg text-gray-900">
                  {selectedRequest ? 'Analysis' : 'Recent analyses'}
                </h2>
                {!selectedRequest && (
                  <p className={`text-xs ${mutedTextClass} mt-0.5`}>
                    {totalPermitsAcrossRecent || 0} permits required across last {recentRequests.length || 0} routes
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedRequest && (
                  <button
                    type="button"
                    onClick={() => setSelectedRequest(null)}
                    className="text-sm font-medium text-gray-700 hover:text-black px-2 py-1"
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActivityOpen(false)
                    setSelectedRequest(null)
                  }}
                  className="text-sm font-medium text-gray-600 hover:text-black px-2 py-1"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="px-5 py-4">
              {selectedRequest ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-base font-semibold text-gray-900">
                      {selectedRequest.origin_city}, {selectedRequest.origin_state} →{' '}
                      {selectedRequest.destination_city}, {selectedRequest.destination_state}
                    </div>
                    <div className={`text-xs ${mutedTextClass} mt-1`}>
                      {(selectedRequest.permit_required_states?.length || 0) > 0
                        ? `${selectedRequest.permit_required_states.length} state${selectedRequest.permit_required_states.length > 1 ? 's' : ''} require permit`
                        : 'No permit required'}
                      {selectedRequest.created_at
                        ? ` · ${new Date(selectedRequest.created_at).toLocaleDateString()}`
                        : ''}
                    </div>
                    {(selectedRequest.weight || selectedRequest.length) && (
                      <div className={`text-xs ${mutedTextClass} mt-1`}>
                        {selectedRequest.weight ? `${Number(selectedRequest.weight).toLocaleString()} lbs` : null}
                        {selectedRequest.weight && selectedRequest.length ? ' · ' : null}
                        {selectedRequest.length ? `${selectedRequest.length} ft` : null}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <a
                      href={`/portal-assist?requestId=${selectedRequest.id}`}
                      className="w-full min-h-[44px] inline-flex items-center justify-center text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 rounded-md transition"
                    >
                      Continue to Portal Assist
                    </a>
                    <a
                      href={`/route-analysis?requestId=${selectedRequest.id}&mode=review`}
                      className="w-full min-h-[44px] inline-flex items-center justify-center text-sm font-semibold border border-gray-300 text-gray-900 hover:bg-gray-50 rounded-md transition"
                    >
                      Re-do analysis
                    </a>
                  </div>
                  <p className={`text-xs ${mutedTextClass}`}>
                    Re-do prefills the form from this route. Review dimensions and preferences, then run when ready — it will not auto-start.
                  </p>
                </div>
              ) : recentRequests.length > 0 ? (
                <div className="space-y-1">
                  {recentRequests.map((req) => {
                    const permitCount = req.permit_required_states?.length || 0
                    const date = req.created_at ? new Date(req.created_at).toLocaleDateString() : ''
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => setSelectedRequest(req)}
                        className="w-full text-left py-3 px-2 -mx-2 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 text-sm truncate">
                              {req.origin_city}, {req.origin_state} → {req.destination_city}, {req.destination_state}
                            </div>
                            <div className={`${mutedTextClass} text-xs mt-0.5`}>
                              {req.weight ? `${Number(req.weight).toLocaleString()} lbs` : null}
                              {req.weight && req.length ? ' · ' : null}
                              {req.length ? `${req.length} ft` : null}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className={`font-medium text-xs ${
                                permitCount > 0
                                  ? 'text-orange-700 sm:text-orange-600'
                                  : 'text-emerald-700 sm:text-emerald-600'
                              }`}
                            >
                              {permitCount > 0
                                ? `${permitCount} permit${permitCount > 1 ? 's' : ''}`
                                : 'Legal'}
                            </div>
                            <div className={`${mutedTextClass} text-xs`}>{date}</div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                  {tools.some((t) => t.id === 'history') && (
                    <a
                      href="/history"
                      className={`block text-center text-sm font-medium ${bodyTextClass} hover:text-black pt-3 border-t border-gray-100 mt-3`}
                    >
                      View all →
                    </a>
                  )}
                </div>
              ) : (
                <div className={`py-8 text-center text-sm ${mutedTextClass}`}>
                  <p>No analyses yet. Run your first route analysis to see history here.</p>
                  <a href={analysisHref} className="inline-block mt-3 text-sm font-semibold text-black underline underline-offset-2">
                    Start New Route Analysis
                  </a>
                  {!canRunRouteAnalysis({ tractorCount }) && (
                    <p className="mt-2 text-xs text-amber-800">{NO_TRACTOR_ANALYSIS_HINT}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
