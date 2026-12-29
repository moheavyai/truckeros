/**
 * Equipment page service-mode scope tests use static source inspection.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import path from 'path'

const equipmentPagePath = path.join(process.cwd(), 'app', 'equipment', 'page.tsx')

function readEquipmentSource() {
  return readFileSync(equipmentPagePath, 'utf8')
}

describe('Equipment page — smart trailer types + axle groups', () => {
  it('declares AxleSpacingsInputs at module scope so axle fields keep focus', () => {
    const source = readEquipmentSource()
    const componentIdx = source.indexOf('function AxleSpacingsInputs')
    const pageIdx = source.indexOf('export default function EquipmentPage')
    expect(componentIdx).toBeGreaterThan(-1)
    expect(pageIdx).toBeGreaterThan(-1)
    expect(componentIdx).toBeLessThan(pageIdx)
    expect(source).toContain('NO_TRACTOR_ANALYSIS_HINT')
  })

  it('wires trailer-types module and smart datalist dropdown', () => {
    const source = readEquipmentSource()
    expect(source).toContain("from '@/lib/trailer-types'")
    expect(source).toContain('getTrailerTypeOptions')
    expect(source).toContain('saveCustomTrailerType')
    expect(source).toContain('TRAILER_TYPE_COUPLING_HINT')
    expect(source).toContain('TRAILER_TYPE_MAIN_HINT')
    expect(source).toContain('list="trailer-type-options"')
    expect(source).toContain('datalist id="trailer-type-options"')
  })

  it('persists custom trailer types on save only (not blur)', () => {
    const source = readEquipmentSource()
    // Save path persists customs
    expect(source).toMatch(/saveTrailer[\s\S]*saveCustomTrailerType/)
    // Blur formats label only — no saveCustomTrailerType on onBlur of trailer-type input
    const typeInputSlice = source.slice(
      source.indexOf('id="trailer-type-input"'),
      source.indexOf('id="trailer-type-input"') + 900
    )
    expect(typeInputSlice).toContain('formatTrailerTypeLabel')
    expect(typeInputSlice).not.toContain('saveCustomTrailerType')
  })

  it('soft-relabels kingpin fields for flip/stinger rear-pin types', () => {
    const source = readEquipmentSource()
    expect(source).toContain('isRearPinTrailerType')
    expect(source).toContain('Nose setback (in, optional — rear pin)')
    expect(source).toContain('Pin → 1st Axle (in)')
  })

  it('wires axle-groups labels into spacing chrome', () => {
    const source = readEquipmentSource()
    expect(source).toContain("from '@/lib/axle-groups'")
    expect(source).toContain('assignAxleGroups')
    expect(source).toContain('formatAxleGroupSummaryLine')
    expect(source).toContain('trailerType={editingTrailer.trailer_type}')
    // Tractor 1-2 / 2-3… and trailer kingpin→first + inter-axle labels
    expect(source).toContain('Tractor axle spacings (inches)')
    expect(source).toContain('Trailer axle geometry (inches)')
    expect(source).toContain('kingpinToFirstAxleIn')
    expect(source).toContain('onChangeKingpinToFirst')
    expect(source).toContain('hasLiftAxle')
    expect(source).toContain('Axle groups:')
  })

  it('uses DimensionInput for overall length on tractor and trailer', () => {
    const source = readEquipmentSource()
    expect(source).toContain('label="Overall Length"')
    expect(source).toContain('overall_length_ft: ft')
    // Lift axle toggle remains on trailers (schema has_lift_axle)
    expect(source).toContain('has_lift_axle')
    expect(source).toContain('Lift axle')
  })

  it('exposes Year/Make/Model on tractor and trailer forms (not trailer_type as make)', () => {
    const source = readEquipmentSource()
    // Tractor form includes Year + Make + Model (VIN already present)
    expect(source).toContain("['Year', 'year', 'number']")
    expect(source).toContain("['Make', 'make', 'text']")
    expect(source).toContain("['Model', 'model', 'text']")
    expect(source).toContain("['Tractor VIN', 'vin', 'text']")
    expect(source).toContain("['Trailer VIN', 'vin', 'text']")
    // Card display: Year Make Model order
    expect(source).toContain('[t.year, t.make, t.model].filter(Boolean).join')
    expect(source).toContain('[tr.year, tr.make, tr.model].filter(Boolean).join')
    // Year integer clamp helpers
    expect(source).toContain('function parseEquipmentYear')
    expect(source).toContain('function emptyToNull')
    expect(source).toContain('y < 1900 || y > 2100')
    expect(source).toContain('trailer_type:')
  })

  it('aligns trailer identity load/save on year/make/model and never make←trailer_type', () => {
    const source = readEquipmentSource()
    // Load path: manufacturer identity from year/make/model columns (not trailer_*)
    expect(source).toContain('make: d.meta.make ?? d.row.make ?? null')
    expect(source).toContain('model: d.meta.model ?? d.row.model ?? null')
    expect(source).toContain('year: d.meta.year ?? d.row.year ?? null')
    expect(source).not.toContain('make: d.meta.make ?? d.row.trailer_make')
    expect(source).not.toContain('model: d.meta.model ?? d.row.trailer_model')
    expect(source).not.toContain('year: d.meta.year ?? d.row.trailer_year')
    // trailer_type still may use legacy trailer_make column for equipment class
    expect(source).toContain('trailer_type: d.meta.trailer_type ?? d.row.trailer_make')

    const saveStart = source.indexOf('async function saveTrailer()')
    const saveSlice = source.slice(saveStart, saveStart + 2800)
    expect(saveSlice).toContain('const identityYear = parseEquipmentYear(payloadData.year)')
    expect(saveSlice).toContain('const identityMake = emptyToNull(payloadData.make)')
    expect(saveSlice).toContain('const identityModel = emptyToNull(payloadData.model)')
    expect(saveSlice).toContain('const identityVin = emptyToNull(payloadData.vin)')
    // dbPayload + structured use identityMake — never trailer_type fallback
    expect(saveSlice).toContain('make: identityMake')
    expect(saveSlice).toContain('model: identityModel')
    expect(saveSlice).toContain('year: identityYear')
    expect(saveSlice).toContain('vin: identityVin')
    expect(saveSlice).not.toMatch(/make:\s*payloadData\.make\s*\|\|\s*payloadData\.trailer_type/)
    expect(saveSlice).toContain('never fall back to trailer_type')
  })

  it('preserves spacing slot indices and seeds tractor 1-2 at 220', () => {
    const source = readEquipmentSource()
    expect(source).toContain('normalizeAxleSpacingSlots')
    expect(source).toContain('never compact')
    // New slots only (not zero-pad then seed — that left the seed path dead)
    expect(source).toContain('NEW slot only')
    expect(source).toContain('out.push(220)')
    expect(source).toContain('idx === 0 ? 220 : 48')
    // Fixed-length UI arrays on change
    expect(source).toContain('normalizeAxleSpacings(editingTractor.axle_spacings, expected)')
    expect(source).toContain('normalizeAxleSpacings(editingTrailer.axle_spacings, expected)')
  })
})

describe('Equipment page — service mode scoping', () => {
  it('skips equipment loads without a selected carrier in service mode', () => {
    const source = readEquipmentSource()

    expect(source).toContain('isServiceModeReadOnly')
    expect(source).toContain("workspaceMode === 'service' && !effectiveOrganizationId")
    expect(source).toContain('resolveEquipmentScope')
    expect(source).toContain('canLoadEquipment')
    expect(source).toContain('canLoadRigs')
    expect(source).toContain('rigOwnerUserId')
    expect(source).toContain('equipmentProfilesLoadOrFilter')
    expect(source).toContain('equipmentOrganizationIdForSave')
  })

  it('blocks create/edit/delete actions in service mode', () => {
    const source = readEquipmentSource()

    expect(source).toContain('if (isServiceModeReadOnly) return')
    expect(source).toContain('equipment is read-only')
    expect(source).toContain('result.userId')
    expect(source).toContain('carrierPrimaryOwnerError')
    expect(source).toContain('loadingPrimaryOwner')
    expect(source).toContain('saveTractor')
    expect(source).toContain('saveTrailer')
    expect(source).toContain('saveCurrentRig')
    expect(source).toContain('deleteRig')
  })

  it('shows empty-state CTA when no carrier is selected', () => {
    const source = readEquipmentSource()

    expect(source).toContain('Select a carrier in the workspace bar above')
  })
})

describe('Equipment page — mobile contrast classes', () => {
  it('defines centralized field style constants with stronger mobile borders/text', () => {
    const source = readEquipmentSource()

    expect(source).toContain('const fieldControlClass =')
    expect(source).toContain('const inputClass =')
    expect(source).toContain('const inputMtClass =')
    expect(source).toContain('const selectClass =')
    expect(source).toContain('const textareaClass =')
    expect(source).toContain('const buttonSecondaryClass =')
    expect(source).toContain('const buttonPrimaryClass =')
    expect(source).toContain('const buttonSuccessClass =')
    expect(source).toContain('const fieldLabelTinyClass =')
    expect(source).toContain('const fieldLabelSectionClass =')
    expect(source).toContain('const fieldLabelMediumClass =')
    expect(source).toContain('const fieldHintTinyClass =')
    expect(source).toContain('const mutedTextClass =')
    expect(source).toContain('const bodyTextClass =')
    expect(source).toContain('const dividerBorderClass =')
    expect(source).toContain('const checkboxClass =')
    expect(source).toContain('const editorShellClass =')
    expect(source).toContain('const cardClass =')
    expect(source).not.toContain('const cardCompactClass =')
    expect(source).toContain('const cardItemClass =')
    expect(source).toContain('const cardPanelClass =')
    expect(source).toContain('const metricChipClass =')
    expect(source).toContain('const metricChipMutedClass =')
    // D2 axle-optimizer card padding parity
    expect(source).toMatch(/cardClass = 'bg-white border border-gray-300 sm:border-gray-200 rounded-2xl p-4 sm:p-5'/)
    expect(source).toMatch(/editorShellClass =[\s\S]*?p-4 sm:p-5/)

    expect(source).toMatch(/border-gray-500 sm:border-gray-300/)
    expect(source).toMatch(/text-gray-900/)
    expect(source).toMatch(/placeholder:text-gray-500/)
    // Labels keep stronger mobile contrast; hints softer; muted body meta mid-strength
    expect(source).toMatch(/fieldLabelTinyClass = 'text-\[11px\] text-gray-600 sm:text-gray-500'/)
    expect(source).toMatch(/fieldHintTinyClass = 'text-\[10px\] text-gray-500'/)
    expect(source).toMatch(/mutedTextClass = 'text-gray-600 sm:text-gray-500'/)
    expect(source).toMatch(/text-gray-700 sm:text-gray-600/)
    expect(source).toMatch(/border-gray-300 sm:border-gray-200/)
    expect(source).toMatch(/border-emerald-300 sm:border-emerald-200/)
    expect(source).toMatch(/accent-emerald-700/)
    expect(source).toContain('`${fieldControlClass}')
    expect(source).toMatch(/bg-emerald-700 hover:bg-emerald-800/)
    expect(source).toMatch(/disabled:bg-gray-500 disabled:text-white/)
    // Secondary buttons include white fill + 44px touch target
    expect(source).toMatch(/buttonSecondaryClass =[\s\S]*?bg-white/)
    expect(source).toMatch(/buttonSecondaryClass =[\s\S]*?min-h-\[44px\]/)
    expect(source).toMatch(/buttonSecondaryClass =[\s\S]*?touch-manipulation/)
  })

  it('page header links New Analysis only (History lives in AppHeader; no Dashboard)', () => {
    const source = readEquipmentSource()
    // Eyebrow + H1 match axle-optimizer visual language
    expect(source).toContain('>Equipment</p>')
    expect(source).toMatch(/text-xs font-semibold uppercase tracking-wide text-gray-500/)
    const headerStart = source.indexOf('Equipment &amp; Rig Builder')
    expect(headerStart).toBeGreaterThan(-1)
    const headerSlice = source.slice(headerStart, headerStart + 700)
    expect(headerSlice).toContain('href="/route-analysis"')
    expect(headerSlice).toContain('New Analysis')
    // AppHeader owns History when activePage=equipment — no dual page-level History CTA
    expect(headerSlice).not.toContain('href="/history"')
    expect(headerSlice).not.toContain('History')
    expect(headerSlice).not.toContain('href="/dashboard"')
    expect(headerSlice).not.toContain('← Dashboard')
    expect(headerSlice).toMatch(/className=\{buttonPrimaryClass\}/)
    expect(source).toMatch(/const buttonPrimaryClass =[\s\S]*?min-h-\[44px\]/)
    expect(source).toMatch(/const buttonSecondaryClass =[\s\S]*?min-h-\[44px\]/)
  })

  it('surfaces Axle Group Optimizer entry near top of main content', () => {
    const source = readEquipmentSource()
    expect(source).toContain('Axle Group Optimizer')
    expect(source).toContain('href="/axle-optimizer"')
    // Placed after page title block, before tabs
    const titleIdx = source.indexOf('Equipment &amp; Rig Builder')
    const axleIdx = source.indexOf('Axle Group Optimizer')
    const tabsIdx = source.indexOf('{/* Tabs */}')
    expect(titleIdx).toBeGreaterThan(-1)
    expect(axleIdx).toBeGreaterThan(titleIdx)
    expect(tabsIdx).toBeGreaterThan(axleIdx)
    // D2: entry card uses shared cardClass padding (axle-optimizer parity)
    expect(source).toMatch(/cardClass.*mb-6|mb-6.*cardClass/)
    // Touch target + keyboard focus parity with hover
    expect(source).toMatch(/axle-optimizer[\s\S]{0,200}min-h-\[44px\]/)
    expect(source).toMatch(/axle-optimizer[\s\S]{0,250}focus-visible:ring-2/)
  })

  it('keeps sparse hints and drops Coming soon / pink rear-pin essays', () => {
    const source = readEquipmentSource()
    expect(source).not.toContain('Coming soon')
    expect(source).not.toContain('FUTURE_FEATURES')
    expect(source).not.toMatch(/text-pink-700/)
    // Trailer type: single soft field-hint line (coupling OR main), not both + essay
    expect(source).toContain('TRAILER_TYPE_COUPLING_HINT')
    expect(source).toContain('TRAILER_TYPE_MAIN_HINT')
    expect(source).toMatch(
      /fieldHintTinyClass[\s\S]{0,250}TRAILER_TYPE_COUPLING_HINT/
    )
    expect(source).not.toContain('formatRigSummaryLine')
    expect(source).toContain('Tractor profile')
    expect(source).toContain('Trailer profile')
    expect(source).toContain('metricChipClass')
    // Plates/VIN omit empty sides (join filtered parts, no "— / value")
    expect(source).toContain('plateParts.join')
    expect(source).toContain('vinParts.join')
  })

  it('wires form controls and cards to shared contrast classes', () => {
    const source = readEquipmentSource()

    expect(source).toContain('className={inputClass}')
    expect(source).toContain('className={inputMtClass}')
    expect(source).toContain('className={selectClass}')
    expect(source).toContain('className={cardClass}')
    expect(source).toContain('className={cardItemClass}')
    expect(source).toContain('className={cardPanelClass}')
    expect(source).toContain('className={editorShellClass}')
    expect(source).toContain('className={checkboxClass}')
    expect(source).toContain('className={fieldLabelTinyClass}')
    expect(source).toContain('className={fieldLabelSectionClass}')
    expect(source).toContain('className={fieldLabelMediumClass}')
    expect(source).toContain('className={`mt-2 w-full ${textareaClass} h-16`}')
    expect(source).toContain('className={`mt-1 w-full ${fieldControlClass} p-3 rounded-xl text-sm`}')
    expect(source).toContain('className={`flex-1 ${selectClass}`}')
    // Buttons use shared tokens (padding lives in the token — no stacked px/py)
    expect(source).toContain('className={buttonPrimaryClass}')
    expect(source).toContain('className={buttonSecondaryClass}')
    expect(source).toContain('className={`${buttonSuccessClass} rounded`}')
    expect(source).toContain('className={`${buttonSecondaryClass} rounded`}')
    expect(source).toContain('className={`flex gap-1 border-b ${dividerBorderClass} mb-6`}')
    expect(source).toContain('className={`mt-3 pt-2 border-t ${dividerBorderClass}`}')
    // Empty preview dashed chrome is mobile-stronger
    expect(source).toMatch(/border-dashed border-gray-500 sm:border-gray-300/)
    // Success CTA includes 44px touch target (New Permits, Save, etc.)
    expect(source).toMatch(/buttonSuccessClass =[\s\S]*?min-h-\[44px\]/)
    expect(source).toMatch(/buttonSuccessClass =[\s\S]*?touch-manipulation/)

    // No bare faint border-only compact inputs left in editors
    expect(source).not.toMatch(/className="border p-1\.5 rounded w-full/)
    // Editor shells use mobile-stronger emerald borders (not fixed emerald-200 only)
    expect(source).not.toMatch(/className="mb-6 bg-white border border-emerald-200 rounded-2xl p-5"/)
    // Save Rig must not override success disabled styles with gray-300
    expect(source).not.toMatch(/buttonSuccessClass\}[^`]*disabled:bg-gray-300/)
    // No bare border-t / border-b utilities without gray scale tokens
    // (end-of-class boundary so border-blue / border-b-2 do not match)
    const bareDividers =
      source.match(
        /className=["'`][^"'`]*\b(border-t|border-b)(?=[\s"'`]|$)(?![^"'`]*(border-gray|\$\{dividerBorderClass|\$\{softDividerBorderClass))/g
      ) || []
    expect(bareDividers).toEqual([])
    // Avoid low-contrast gray-400 text on the equipment shell
    const faintUi = source.match(/className=\{?[`'"][^`'"]*text-gray-400/g) || []
    expect(faintUi).toEqual([])
    // Inverted sm pairs (faint first) should not appear for field chrome
    expect(source).not.toMatch(/border-gray-300 sm:border-gray-500/)
    expect(source).not.toMatch(/text-gray-500 sm:text-gray-600/)
    // No dead padding stacks on secondary/primary/success tokens (padding lives in tokens)
    expect(source).not.toMatch(/className=\{`px-4 py-1\.5 \$\{buttonSecondaryClass/)
    expect(source).not.toMatch(/className=\{`text-sm px-4 py-1\.5 \$\{buttonSuccessClass/)
    expect(source).not.toMatch(/className=\{`px-5 py-3 \$\{buttonSecondaryClass/)
    expect(source).not.toMatch(/className=\{`px-8 py-3 \$\{buttonSuccessClass/)
    expect(source).not.toMatch(/className=\{`text-sm px-3 py-1\.5 \$\{buttonSecondaryClass/)
    // Clear / Save Rig / Build New Rig use tokens without padding overrides
    expect(source).toContain('className={`${buttonSecondaryClass} rounded-xl`}')
    expect(source).toContain('className={`${buttonSuccessClass} font-semibold rounded-xl`}')
    expect(source).toMatch(/setActiveTab\('builder'\)[\s\S]{0,80}className=\{buttonSecondaryClass\}/)
  })

  it('keeps fieldControlClass token parity with LicensePlateFields', () => {
    const equipment = readEquipmentSource()
    const lpf = readFileSync(
      path.join(process.cwd(), 'components', 'LicensePlateFields.tsx'),
      'utf8'
    )
    const tokenRe =
      /const fieldControlClass =\s*\n?\s*'([^']+)'/
    const eq = equipment.match(tokenRe)?.[1]
    const lp = lpf.match(tokenRe)?.[1]
    expect(eq).toBeTruthy()
    expect(lp).toBe(eq)
    expect(lpf).toContain("const fieldLabelTinyClass = 'text-[11px] text-gray-600 sm:text-gray-500'")
  })
})