# TruckerOS Document Library — Version 1 Spec

**Status:** Proposed spec, for review. No application code, storage bucket, or database changes in this PR.

**Date:** 2026-12-31

**Related plan:** [PR #95](https://github.com/moheavyai/truckeros/pull/95), `docs/plans/compliance-bot-v1.md`. That file is proposed in PR #95 and is not on `main` yet.

## In plain words

Each company gets one private place to save and find every permit it has obtained, along with equipment and compliance documents. After an upload, TruckerOS reads the permit details and asks a person to confirm them. Corridor Pilot then checks those saved details for each new load and always reruns the full state and route analysis. Compliance deadlines and reminders stay in one place, using the same documents.

## 1. Scope and decisions

Store the following per company (`organizations.id`):

| Section | Documents |
| --- | --- |
| Permits | Single-trip oversize/overweight permits; annual or blanket permits. Keep every permit obtained, including expired, used, amended, and superseded permits, for reference. |
| Equipment | Registrations, IRP cab cards, trailer specifications, annual inspections, and other equipment documents. |
| Compliance | UCR, IFTA licenses and quarterly returns, Form 2290 and stamped Schedule 1, auto and cargo insurance, and other compliance records. |
| Restricted driver documents | Optional CDL and medical records already tracked by PR #95. Owners and Admins only. Do not store Social Security numbers, bank details, portal passwords, or drug-test results. |

Version 1 does not apply for permits, amend permits, file forms, or pay fees. An old permit can be used as a reference for a similar load, but it only covers a new load when every coverage check passes. The issued permit and the state's current requirements take precedence over anything TruckerOS extracts.

## 2. Current state

Checked on December 31, 2026 against `main` and read-only database queries:

- The TruckerOS Supabase project has no storage buckets and no company document tables.
- `/portal-assist` (`app/portal-assist/page.tsx`) has a permit PDF upload written for a `portal-pdfs` bucket. It stores a path in `portal_submissions.pdf_reference`. The path is tied to a user and a permit request, not to a company. No portal submission currently has a PDF reference.
- That upload creates a one-hour signed link and, if that fails, falls back to `getPublicUrl()`.
- `POST /api/analyze-permit` runs the full permit analysis (`processPermitRequest` in `agents/permit-agent.ts`) and can save to `permit_requests`.
- `permit_requests` and `portal_submissions` belong to users and have no organization column. Linking either one to a company document requires an explicit company selection and ownership check.
- `equipment_profiles` is the primary vehicle record. The older `tractors` and `trailers` tables are optional, as in PR #95. There is no existing assignment of a driver to a truck; `driver_id` is a carrier employee number.

## 3. One data model, reconciled with PR #95

Neither plan has been implemented, so reconciliation happens before the first migration. Use **one private bucket and one document table** for both features.

| PR #95 proposal | Agreed design in this spec |
| --- | --- |
| `compliance_documents` requires `item_id` and `cycle_number`. | Keep the table name `compliance_documents` and extend it into the shared document table. The interface calls it **Documents**. A document can exist without a compliance item, such as a trailer specification or an old permit. |
| One file belongs to one compliance item and cycle. | Move those links to `compliance_document_links`. One file can support several items, for example one Form 2290 covering two trucks, and one item can have several files. Each link records its cycle so past renewals remain intact. |
| Unnamed private document bucket. | One private bucket, `company-documents`. The same bucket serves Documents, Compliance, and `/portal-assist`. |
| Path `<organization_id>/<item_id>/<random file id>`. | Path `<organization_id>/<document_id>/<random file id>`. Generate it on the server and never put names, VINs, or permit numbers in the path. |
| Separate future work for reading documents. | The document library adds extraction with required human confirmation. Manual entry remains available. The compliance bot uses the confirmed result; it does not run a second extraction. |
| Owners and Admins only; driver views later. | Keep that default. Add proposed optional driver sharing as a narrow, later phase (section 4). |
| `compliance_items`, `compliance_cycles`, `compliance_alerts`, `compliance_audit_log`, and one daily job. | Reuse all of them. Do not create a second reminder system or a second audit log. |

If this spec and PR #95 differ after approval, this shared design replaces the PR #95 document details listed above. The first implementation PR records the same reconciliation in `docs/plans/compliance-bot-v1.md` if that file has been merged by then. If PR #95 merges second, update it before merging. Do not merge two conflicting migrations.

### 3.1 Migration order

1. **Shared foundation migration**, created and applied once by whichever feature is built first:
   - `compliance_can_manage(org)`, exactly as defined in PR #95.
   - `compliance_audit_log`, as defined in PR #95, plus a nullable `document_id` and a trigger that checks the document belongs to the same organization.
   - `compliance_documents`, `document_links`, issued-permit tables, driver assignment tables, coverage snapshots, and the private bucket, all with RLS.
2. **Compliance migration** from PR #95 creates its remaining tables (`compliance_items`, cycles, alerts, preferences, actions, job runs) and then `compliance_document_links`.
3. Both implementations use the same migration definitions. Register migrations in the repository's migration manifest and tests. Test locally first. Apply to production only after Andre approves the spec and separately approves that database change.

The document library can launch after step 1. The Compliance section can still group and display compliance documents. Expiration reminders begin when step 2 and the PR #95 daily job are available; existing confirmed documents are then offered for linking.

### 3.2 Shared document table

The SQL below is a schema sketch. The implementation migration adds the remaining checks, indexes, and triggers.

```sql
create table public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  section text not null check (section in ('permits','equipment','compliance','driver')),
  document_type text not null,            -- single_trip, annual, registration, cab_card,
                                         -- trailer_specs, ucr, ifta, form_2290, insurance, ...
  display_name text not null,
  issuer text,
  jurisdiction text,                      -- state, federal, or other
  reference_number text,
  document_year integer,
  period_start date,
  expires_on date,                        -- null if no expiration or unknown
  expiration_status text not null default 'unknown'
    check (expiration_status in ('dated','no_expiration','unknown')),
  fee_cents integer check (fee_cents >= 0),
  convenience_fee_cents integer check (convenience_fee_cents >= 0),
  total_cents integer check (total_cents >= 0),
  paid_on date,
  bucket_id text not null default 'company-documents'
    check (bucket_id = 'company-documents'),
  storage_path text not null unique,
  content_type text not null
    check (content_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  sha256 text,                            -- hash of the stored file, computed by server
  upload_status text not null default 'pending'
    check (upload_status in ('pending','ready','failed','quarantined')),
  extraction_status text not null default 'not_started'
    check (extraction_status in ('not_started','processing','needs_review','confirmed','failed')),
  extraction_data jsonb,                  -- suggestions, confidence, source page; limited in size
  driver_shared boolean not null default false,
  supersedes_document_id uuid,
  archived_at timestamptz,
  uploaded_by uuid not null references auth.users(id),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (supersedes_document_id, organization_id)
    references public.compliance_documents(id, organization_id),
  check (split_part(storage_path, '/', 1) = organization_id::text
         and split_part(storage_path, '/', 2) = id::text),
  check ((expiration_status = 'dated') = (expires_on is not null)),
  check (not driver_shared or section <> 'driver')
);

create unique index compliance_documents_duplicate_file
  on public.compliance_documents (organization_id, sha256)
  where sha256 is not null and archived_at is null and upload_status = 'ready';
create index on public.compliance_documents (organization_id, section, expires_on);
```

Validate `document_type` against an allowed list for each section in server code and a database check. Deduplicate only within the same company; never reveal that another company uploaded the same file. Offer to restore or link an existing archived copy instead of storing a second one.

Store files as immutable objects. An amended permit, renewal, or better scan creates a new document that points to the previous one. Keep the previous version searchable under history.

### 3.3 Links to existing records

`document_links` connects a document to zero or more of the company's equipment, drivers, loads, and portal submissions:

- `id`, `organization_id`, `document_id`, with a composite foreign key to `compliance_documents (id, organization_id)`.
- Exactly one target: `equipment_profile_id`, `tractor_id`, `trailer_id`, `member_profile_id`, `team_member_profile_id`, `permit_request_id`, or `portal_submission_id`.
- Unique constraint per document and target.
- A trigger checks every target belongs to the same organization. Legacy tractors and trailers need the Owner confirmation described in PR #95 and a recorded company association before they can be linked.
- For a user-owned `permit_requests` or `portal_submissions` row, the person creating the link must own that row and be an Owner or Admin of the selected company. Reject linking the same request or submission to documents in different companies. This does not change who can read the original request or submission.
- Block changes to an equipment or profile record that would move it to another company while documents refer to it.

`compliance_document_links`, created with the compliance migration:

```sql
create table public.compliance_document_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  document_id uuid not null,
  item_id uuid not null,
  cycle_number integer not null check (cycle_number >= 1),
  created_at timestamptz not null default now(),
  unique (document_id, item_id, cycle_number),
  foreign key (document_id, organization_id)
    references public.compliance_documents(id, organization_id),
  foreign key (item_id, organization_id)
    references public.compliance_items(id, organization_id)
);
```

Validate that the cycle is the item's current cycle or a recorded past cycle.

## 4. Access and privacy

| Role | Proposed access |
| --- | --- |
| Owner, Admin | Direct membership in that company. Upload, view, download, confirm, correct, share, archive, and restore all of its documents. |
| Driver | No access by default. Proposed later phase: an Owner or Admin turns on driver sharing for the company and can then mark specific documents as shared with drivers. The driver gets read-only access only to shared documents for trucks or trailers currently assigned to that driver. |
| Permit Clerk, Viewer | No access by default. Revisit separately if needed. |
| Other companies, signed-out visitors | No access. MoHeavy AI does not receive access through this feature. |

Use `organization_memberships` directly, as PR #95 does. Do not authorize from user-editable metadata. A user who belongs to several companies must select the company; the server verifies membership on every request. Do not infer the company from a company name alone.

### Driver sharing proposal

- Add `document_driver_assignments`: `organization_id`, `driver_user_id`, `equipment_profile_id`, `starts_at`, optional `ends_at`, and `created_by`. Only Owners and Admins manage assignments. Check that the driver is a current member and the equipment belongs to the company.
- Add an organization-level switch, off by default, stored in a small `document_settings` table with one row per organization and the same RLS.
- Shareable candidates are registrations, cab cards, and permits for the assigned equipment. Keep taxes, IFTA returns, UCR receipts, full insurance policies, and all driver personal records with Owners and Admins in v1. If insurance proof is needed in the cab, share only a separate certificate that an Owner explicitly marks.
- Before sharing, show that the driver will see the **entire file**, including any other vehicles listed on it. For v1, require the driver to be assigned to every equipment item linked to that document. This prevents a shared two-truck document from exposing the other truck's details.
- Recheck membership, assignment, sharing, and archive status on every request. Removing a driver ends access immediately for new requests; an already issued link can last until its short expiry.
- Drivers cannot upload, edit, or read the Compliance dashboard, extraction data, audit history, or structured permit tables. Give drivers a separate server response containing only the document name, type, expiration, and an authorized viewing action. Do not grant drivers direct table access to full document rows, because those rows contain fees and extraction data.

### Database and storage enforcement

- Enable RLS on every new table. Revoke default privileges from `public`, `anon`, and `authenticated`, then grant only what is needed. Existing default privileges in this project are broad, including truncate, so explicit revocation matters.
- Owners and Admins receive `SELECT` through policies using `public.compliance_can_manage(organization_id)`. All child tables use the same company check.
- Keep writes server-controlled, consistent with PR #95: server endpoints or restricted database functions verify the signed-in user and company, then write the change and audit entry together. Use the user's own database session where possible.
- If an implementation allows direct user writes, every insert, update, and delete policy must check the same company; updates need both `USING` and `WITH CHECK`, and company and storage path must be immutable.
- Any security-definer helper must use an empty `search_path`, check `auth.uid()`, and have execute rights revoked from `public` and `anon`. Views use `security_invoker`.
- Create `company-documents` with `public = false`, a 10,485,760-byte file limit, and allowed MIME types `application/pdf`, `image/jpeg`, and `image/png`.
- Storage read policy: permit reading an object only when `bucket_id = 'company-documents'` and its path matches a ready document the caller may read. Match the full stored path, not just the first folder.
- Upload through server-issued, path-specific signed upload URLs after authorization. Do not give browser users general insert, update, or delete access to the bucket. If the chosen Supabase upload flow requires additional storage policies, limit them to the exact pending object and test them.
- No public read policy for this bucket. Review all existing storage policies before release, because permissive policies combine with OR.
- Service-role credentials stay on the server only. API keys, MCP tools, and automated assistants get no document access in v1.
- Log uploads, extraction confirmation, corrections, driver sharing, archive, and restore in `compliance_audit_log`. Record signed-link issuance for viewing and downloading as an event without saving the link. Never log document contents, full VINs, or signed URLs.

## 5. Extracted permit records

Extract each permit once after upload. Corridor Pilot queries these structured records and never opens PDFs during a load analysis.

`issued_permits` holds one row per state permit. Normally one uploaded file contains one permit; if a file contains permits for several states, let the reviewer create separate rows tied to that same file. A permit must be distinguished from an application, draft, payment receipt, or rejection.

| Field | Type and meaning |
| --- | --- |
| `id`, `organization_id`, `document_id` | Identity and company. Composite foreign key to the shared document. |
| `permit_number` | Text, preserving the printed number and leading zeros. |
| `state_code` | Two-letter issuing state. |
| `permit_type` | `single_trip` or `annual`. Map a blanket permit to `annual` when it authorizes repeated travel over a date range. Send other permit types to manual review. |
| `holder_name`, `holder_usdot` | Permit holder name and USDOT as printed; reviewer confirms the holder matches the company. |
| `issued_on` | Optional issue date. |
| `valid_from`, `valid_to` | Inclusive dates as printed. Both required before automatic coverage. |
| `valid_from_at`, `valid_to_at`, `time_zone` | Exact start and end when printed, with the issuing state's time zone. |
| `max_length_in`, `max_width_in`, `max_height_in` | Maximum overall loaded dimensions, normalized to inches. |
| `max_front_overhang_in`, `max_rear_overhang_in` | Overhang limits when stated. |
| `max_gross_weight_lb` | Maximum gross vehicle weight. |
| `axle_limits` | Structured axle and axle-group limits: axle count, individual or group weights, and spacing, where stated. |
| `limit_rules` | For each dimension and weight: `maximum`, `explicitly_unrestricted`, or `unknown`. A missing value is unknown, never unlimited. |
| `equipment_scope` | `listed_equipment`, `company_wide`, or `unknown`. Company-wide applies only when the permit actually allows any company vehicle. |
| `load_description`, `load_restrictions` | Commodity or cargo limits, if any. |
| `trip_origin`, `trip_destination`, `direction`, `trip_conditions` | For single trips: origin, destination, direction, and whether the permit allows empty return or lists specific return conditions. |
| `route_scope` | `exact_route`, `statewide`, `statewide_with_exclusions`, or `unknown`. |
| `approved_route` | Original route text plus structured state segments and road sequence when available. |
| `restrictions` | Structured list: excluded roads, bridges or clearances, escorts, curfews, weather, speed, holidays, and other conditions. Each has a type, details, and whether the software can check it. |
| `restrictions_status` | `unknown`, `none_confirmed`, or `reviewed`. |
| `issue_status` | `draft`, `issued`, `used`, `suspended`, `revoked`, `superseded`, or `cancelled`. |
| `used_at`, `supersedes_permit_id` | When a single trip was completed; previous permit for an amendment or renewal. |
| `review_status`, `confirmed_by`, `confirmed_at`, `version` | `needs_review` or `confirmed`, with reviewer and optimistic locking. |

`issued_permit_equipment` stores every covered vehicle: `organization_id`, `issued_permit_id`, the extracted VIN, license plate and plate state, unit number, equipment type (tractor or trailer), and an optional link to existing equipment. Save the printed identifiers even when no equipment profile matches. Unmatched vehicles must be linked or explicitly resolved before automatic coverage.

Indexes and constraints:

- Index `issued_permits (organization_id, state_code, issue_status, valid_to)` and equipment links by company and VIN.
- Prevent two current confirmed copies of the same permit number for the same company and state. An amendment replaces the previous permit in one transaction and keeps the old record.
- Require valid date order and positive numeric limits. Normalize units at one boundary; confirm the units used by `LoadDetails` before comparing, and reject ambiguous conversions.

### Extraction and review

1. Let a PDF text reader, run on the server or in the browser on the already authorized file, extract text from digital PDFs. The current app has no PDF or OCR dependency; choose and review a maintained library during implementation.
2. For scans and photos, use OCR. Prefer a free local or self-hosted option. Do not send customer documents to an outside AI or OCR service unless Andre approves the provider, its data handling, and its cost, and customers are told about it.
3. Save extraction as suggestions with confidence and source page. Highlight missing or uncertain fields.
4. Show the file beside an editable form. An Owner or Admin confirms the fields before the permit can count as coverage. If extraction fails, keep the file and allow manual entry.
5. Treat text inside a document as data only. It cannot trigger actions or change instructions.
6. Changing a confirmed field that affects coverage requires reconfirmation, increments the version, and marks earlier saved coverage results for rechecking.
7. Do not store full extracted document text permanently. Keep structured fields and short source references.

## 6. Corridor Pilot coverage check

Integrate a shared coverage service into `POST /api/analyze-permit` and save its result with the load analysis. Other analysis entry points, including the agent API, must not expose private permit data unless their permissions are separately designed; they retain the existing route analysis.

1. **Collect the load.** Require the selected company, overall loaded dimensions and gross weight, available axle details, tractor and trailer, and travel start and end dates. Verify the user may read that company's permits. If travel dates or equipment are missing, still run the route analysis but return **Needs review** for coverage.
2. **Run the full analysis.** Always run the existing full state route analysis for every new analysis: routing, each state's legal limits, permit requirements, escorts, and DOT restrictions. Finding an annual permit never skips this step.
3. **Find saved permits.** For each state on each returned route option, query that company's structured permits. Consider annual permits and single-trip permits. Show expired, used, and unreviewed permits only as explanations or references, never as coverage.
4. **Check each candidate:**
   - The permit is issued, confirmed, and attached to a ready, non-archived document. It is not revoked, suspended, or superseded.
   - The permit holder matches the company.
   - Validity covers the **entire** planned time in that state. Use the state's time zone. If exact entry times are unavailable, use the full travel date range. With only dates on the permit, the last day ends at the end of that day in the issuing state's time zone; if that time zone is uncertain, require review.
   - The tractor and trailer are covered, or the permit explicitly covers the whole company.
   - Every dimension, overhang, gross weight, and axle or axle-group value is within the permit. If the state analysis says a dimension needs a permit and the saved permit has no confirmed limit for it, return **Needs review**. If the analysis is missing required load data, do not assume coverage.
   - Cargo restrictions match the load.
   - A single-trip permit matches this trip's origin, destination, direction, and linked load. A previously used single-trip permit cannot cover another trip. If it is linked to a different load, show it as a reference and ask for review.
5. **Check the route against the permit.** Compare the route with approved roads, excluded roads, bridges, clearances, escorts, and travel-time restrictions from both the permit and current state rules. Use the stricter requirement when both apply. An annual permit does not override a posted bridge limit or a state restriction.
   - If a permit condition cannot be checked automatically, return **Needs review** and show the condition.
   - If the route conflicts and a different route may work, offer a revised route and rerun the **full** analysis for it. Allow at most two automatic attempts, then let the user choose. Recheck every state on the revised route because the states crossed may change.
6. **Choose a result per state.** Prefer a fully matching single-trip permit already issued for this load; otherwise use a fully matching annual permit. Do not combine parts of two permits to claim coverage. Keep the remaining candidates visible as alternatives.
7. **Save and show the result.** Save a snapshot for saved analyses and return unsaved results inline.

| State result | Meaning |
| --- | --- |
| No permit needed | The full state analysis found no permit requirement for this load and route. |
| Covered | A confirmed issued permit matches the load, dates, equipment, and route, and the full analysis found no unresolved conflict. |
| Needs review | A possible permit exists, or some required information is missing or cannot be checked automatically. Explain why. |
| Permit needed | A permit is required and no saved permit covers this state. Show why nearby candidates failed, such as "expired", "too wide", or "different trailer". |

If any state needs a permit, the load is not fully covered. If the route analysis or permit lookup fails, show **Coverage could not be checked**; never show the load as covered. Users without permission still get the normal route analysis, with a message that saved permits were not checked.

Show existing estimated permit costs and a separate **estimated cost of permits still needed**. Remove a state's fee from the remaining estimate only when that state is fully covered. Do not change the meaning of existing saved analysis fields without a migration.

Store snapshots in `permit_coverage_checks`: company, optional permit request, analysis identifier, route option, input summary, travel dates, each state's result and reasons, matched permit IDs and versions, rule-analysis version or timestamp, and check time. Do not store document bytes. When the user changes the route, dates, equipment, or load, or opens an old analysis before dispatch, rerun or clearly mark the result as needing a new check. Also mark it when a matched permit changes.

Rerunning an analysis is allowed; it must not reuse a saved result as a substitute for the full analysis. Saving or checking an analysis does not consume a single-trip permit. An Owner or Admin marks the trip completed, which marks that single-trip permit used. If two upcoming loads select the same single-trip permit, warn both before dispatch.

Every issued permit uploaded from the analysis result, `/portal-assist`, or the library enters the same growing history. Past permits remain searchable by permit number, state, type, date, and equipment. **Use as reference** can copy details into a new draft, clearly labeled, without making the old permit valid again.

## 7. Dedicated compliance section

- `/documents?section=compliance` groups UCR, IFTA, Form 2290, insurance, and other compliance documents, with company and vehicle filters and current, expiring, expired, and missing-date views.
- Each document links to its compliance item at `/compliance/[id]`. The compliance item shows the same files through `compliance_document_links`. Uploading from either screen creates one document.
- After confirmation, suggest linking or creating the matching compliance item. An Owner or Admin confirms the link. Merge duplicates by company, requirement, subject, and period.
- The confirmed permit row is the source for permit validity. For other documents, the confirmed document expiration is the source suggested to the compliance item. If the compliance item has a different date, show both and ask the user which to use. Never silently overwrite a confirmed deadline.
- Annual permits, registrations, insurance, UCR, and other expiring records use PR #95's existing alerts and daily job. Single-trip permits do not create yearly renewal reminders. Show their short expiration in the library and load analysis.
- Uploading a receipt does not by itself complete a compliance cycle. Offer to mark the matching cycle complete, and require the human confirmation already required by PR #95. Filing and payment remain manual.
- Archiving or replacing a document never deletes compliance history. Warn if the archived file is the only evidence for a current compliance item.

## 8. Upload and viewing

### Screens

Follow `DESIGN.md` and `RULES.md`, as PR #95 does. Support desktop and phones.

- **Documents** in the main navigation, at `/documents`, for Owners and Admins.
- Tabs: **All**, **Permits**, **Equipment**, **Compliance**. Permit filters include single-trip versus annual, state, dates, equipment, and status.
- Search by name, permit or reference number, state, and equipment. Paginate results.
- **Upload document:** choose company and category, drag files on desktop or choose a file or take a photo on a phone, then review extracted details.
- `/documents/[id]`: preview, structured details, linked equipment and loads, linked compliance items, version history, and actions to download, replace, archive, or restore.
- Link equipment documents from equipment pages and permits from load analyses and `/portal-assist`.
- Later driver view: a simple read-only list of shared documents for the driver's assigned equipment.
- Use `InlineNotice` and plain-language errors, with visible labels for every field.

### Upload flow

1. The user selects a file. The browser checks type and size and compresses large photos as described in section 9.
2. The server authenticates the user, verifies Owner or Admin membership, checks the company quota, reserves a pending document row, and issues a short-lived signed upload URL for that exact path. Upload directly to Supabase Storage so files above the hosting provider's request-size limit still work.
3. When the upload finishes, the server reads the stored object and verifies actual size, detected file type from file contents, and hash. Do not trust the filename or the browser's declared MIME type. Reject unsupported, empty, mismatched, or oversized files.
4. Scan files for malware using an approved available scanner before making them available to other users. If the selected plan cannot provide scanning, document the remaining risk and get approval before launch. Reject encrypted PDFs that cannot be inspected, and do not allow SVG, HTML, or archives.
5. Mark the document ready and start extraction. The file can be saved to review later.
6. If upload or registration fails, allow a safe retry with the same upload identifier. Clean up abandoned pending uploads after 24 hours through the Storage API. Never mark a failed upload as a usable document.

### Viewing

- `GET /api/documents/[id]/access` authenticates the user, checks document access, and creates a new signed link when the user clicks **View** or **Download**. Expire links after **5 minutes**.
- Store only the document ID and storage path. Never save signed links in the database, browser local storage, logs, or analytics.
- Use `Cache-Control: no-store` for access responses and `rel="noreferrer"` on new-tab links. Do not create public sharing links.
- If signing fails, show "This document can't be opened right now. Try again." and keep the saved document. No fallback to a public URL.
- A copied signed link works for anyone holding it until it expires, which is why links are short-lived.

### Fix `/portal-assist`

1. Remove the `getPublicUrl()` fallback in `handlePdfUpload` and stop storing link URLs in the attached-files list. If signing fails, show an error.
2. Ship that small fix promptly, even before the library launches. Until the shared library exists, the immediate fix can keep using the existing upload design but must only use signed links. Since the `portal-pdfs` bucket does not exist, do not create it just for this fix.
3. When the library launches, switch `/portal-assist` to the shared upload, review, and viewing components. Require a company selection; never upload under the current `'demo'` fallback path.
4. Store the link through `document_links`. For compatibility, `portal_submissions.pdf_reference` may keep the storage path only. Validate on the server (`/api/portal-submissions`) that a submitted reference belongs to the user, the selected company, and the same submission, and reject arbitrary URLs.
5. Update the summary display, which currently prints the raw PDF reference, to show **View document** or **Download**. The saved upload remains available even if link creation fails.
6. Bulk saves keep the current rule: attach a PDF only to the selected state.
7. An uploaded file or a `pdf-received` status does not prove an issued permit. Only a confirmed issued-permit record counts for coverage.
8. Search the repository for other document uses of `getPublicUrl` and add a regression test. Legacy references, if any appear before launch, must be mapped through an authorized document record; never open an arbitrary stored URL.

## 9. Storage usage and cost

The 2027 UCR receipt is about **66 KB**. That is a small, one-page digital PDF. Permits, scanned pages, and phone photos will often be larger. The following are planning assumptions, not measured customer averages. Use decimal units here: 1 MB = 1,000 KB and 1 GB = 1,000 MB.

Assume 60% of permits are digital PDFs averaging 150 KB and 40% are compressed scans averaging 600 KB, for an average of **330 KB per permit**. Assume other documents average **400 KB**.

| Customer example | Documents added per year | Estimated files per year | After 3 years | After 5 years |
| --- | --- | --- | --- | --- |
| Owner-operator, 1 truck | 48 permits + 30 other = 78 | about 28 MB | about 0.08 GB | about 0.14 GB |
| Small carrier, 2 trucks | 144 permits (4 trips/month × 3 states) + 40 other = 184 | about 64 MB | about 0.19 GB | about 0.32 GB |
| Larger carrier, 10 trucks | 500 permits + 150 other = 650 | 225 MB | about 0.68 GB | about 1.13 GB |

If every document were the size of the UCR receipt, the small carrier's 184 documents would be only about 12 MB per year. If all 184 were at the 10 MB limit, they would be about 1.84 GB per year. Typical use should be far below that ceiling.

Allow roughly another 5–10 KB per document for database metadata, links, and indexes, plus coverage snapshots. For the small carrier, estimate 1–3 MB of database growth per year initially, then measure actual snapshot growth. Coverage snapshots are retained with saved loads; keep each one compact.

### Provider costs

From [Supabase pricing](https://supabase.com/pricing), checked December 31, 2026. Allowances are shared across the organization, including other projects:

- Free: 1 GB file storage, 5 GB egress and 5 GB cached egress.
- Pro: from $25/month, 100 GB file storage, then $0.0213 per GB per month; 250 GB egress, then $0.09/GB, and 250 GB cached egress, then $0.03/GB.
- Recheck prices and the actual plan before launch. Do not upgrade a plan without approval.

| After 5 years, small carriers only | Stored files | Monthly file storage at the full overage rate |
| --- | --- | --- |
| 1 carrier | 0.32 GB | under $0.01 |
| 10 carriers | 3.2 GB | about $0.07 |
| 100 carriers | 32 GB | about $0.68 |
| 1,000 carriers | 318 GB | about $6.76 |

These figures price all stored files at the overage rate as a simple upper estimate; actual overage charges apply only above the included allowance. They exclude the base plan, database, bandwidth, backups, and extraction.

If a small carrier opens 100 documents of 330 KB in a month, that is about 33 MB of downloads. Even pricing all of it at $0.09/GB is about $0.003 per month. Coverage checks use database queries and do not download files.

The Free plan's 1 GB would hold roughly **15 small carriers for one year**, less if they mostly upload photos or share the allowance with other data. Start on the existing plan, monitor usage, and warn the platform owner at 70% and 85% of the allowance.

Supabase [database backups do not include stored file contents](https://supabase.com/docs/guides/platform/backups). Plan a separate private backup of documents and test restoring it. A full extra copy adds roughly the same amount of stored data again; price that backup according to the chosen destination before launch.

Extraction and maintenance are separate costs. Local text extraction avoids a per-document service charge but uses computing resources. Measure extraction time during the pilot, and set a monthly limit before enabling any paid OCR. Maintenance includes reviewing usage, cleaning failed uploads, checking backups, and updating dependencies. Revisit estimates after the first 30 days and again after 90 days using actual file sizes and downloads.

### File limits and compression

- Keep the **10 MB (10,485,760 byte)** maximum per stored file in the browser, server, database, and bucket.
- Accept PDF, JPG, and PNG. Compress phone photos in the browser when they exceed about 1 MB or 2,400 pixels on the longest side. Aim for 300 KB to 1 MB, resizing to at most 2,400 pixels and converting to JPEG. Remove location metadata during this conversion.
- Accept original photos for compression up to 25 MB; reject larger originals and ask the user to retake the photo or upload a smaller file. If the compressed image is still over 10 MB, reject it.
- Show a preview after compression and ask the user to confirm that text, VINs, signatures, and barcodes are readable. If compression makes the document unreadable, reject it and ask for a new scan.
- Keep normal digital PDFs unchanged because rewriting them can damage signatures. For a scanned PDF over 10 MB, ask the user to upload a smaller scan or separate the document into smaller files. Do not silently discard pages.
- Reject unsupported formats, including HEIC, with a message explaining how to export a JPEG or PDF.
- Propose a warning to the company at 800 MB and a default company allowance of 1 GB for the pilot. Andre can change this before pricing is set. Notify rather than deleting anything. Archived documents and older versions count toward usage because they still occupy storage.
- Show the company its storage use. Enforce quota checks on the server, including pending uploads, so simultaneous uploads cannot exceed the limit.

## 10. Retention, export, and deletion

- Keep the permit library indefinitely in v1. Expired and used permits remain searchable. Archived documents appear when the user includes archived items.
- Archive rather than delete. Archiving a document stops its permits from providing automatic coverage.
- Owners can export their company's documents and an index of metadata. Exports use authenticated access and are not stored publicly.
- Agree on retention periods by document type before adding automatic deletion, as PR #95 already notes. Permanent deletion requires an explicit owner request and a check for compliance links and retention needs. Delete files through the Storage API and keep a minimal audit record.

## 11. First document: 2027 UCR receipt

After the spec is approved, the shared storage and database are deployed with separate production approval, and the bucket is verified private, file MoHeavy LLC's **2027 UCR receipt** as the first document.

1. Select the MoHeavy, LLC organization by its public USDOT number, **4494076**, and MC number, **1776943**. There is more than one organization with the same company name; do not select by name. Confirm the intended owner.
2. Upload the receipt from its private handoff location through the same upload flow. Do not commit the receipt, its contents, or internal identifiers to this public repository.
3. Save it in the **Compliance** section as type **UCR**, year **2027**. Record the receipt reference, payment date, base fee, convenience fee, total paid, and expiration **December 31, 2027**, from the receipt.
4. Have an Owner confirm the details. When the compliance feature is available, link the same document to the company's UCR item and offer to complete the 2027 cycle. Set the next reminder for the 2028 renewal without duplicating alerts.
5. Verify the bucket is still private, the owner can open the file through a signed link, and a signed-out request cannot read the object. Running the import again must find the existing document instead of creating a duplicate.

Until then, keep the receipt in its current private location.

## 12. Build phases

Each phase is a separate PR. Never push directly to `main`. No paid upgrades without approval.

| Phase | Work | Done when |
| --- | --- | --- |
| 0. Review | Andre reviews this spec and its reconciliation with PR #95. | Spec approved for implementation. |
| 1. Small security fix | Remove the public URL fallback in `/portal-assist`. Can ship independently after review. | Signed-link failure shows an error and never creates a public URL. |
| 2. Shared storage and library | Shared foundation migration, upload, manual entry, viewing, library sections, and portal integration. | Local and preview tests pass. Production migration requires Andre's approval. Then file the first UCR receipt. |
| 3. Extraction | Extract permit and compliance fields, with human review. | Test documents extract correctly and unconfirmed data never counts as coverage. |
| 4. Corridor Pilot | Coverage checks, route restriction checks, results, and saved snapshots. | Coverage acceptance tests below pass. |
| 5. Compliance connection | Link documents to PR #95 items, cycles, and alerts. Can happen earlier if compliance ships first. | One upload appears in both places and creates no duplicate reminders. |
| Later, optional | Driver read-only sharing. | Andre approves the driver rules and driver access tests pass. |

## 13. Acceptance checklist

Use fictitious documents and test data only.

- [ ] An Owner and an Admin can upload, review, view, download, replace, archive, and restore each document category.
- [ ] Signed-out users, drivers without sharing, Permit Clerks, Viewers, and members of another company cannot list, read, or change documents, permit records, or files.
- [ ] If driver sharing is enabled, a driver sees only shared documents for currently assigned equipment. Ending the assignment removes access.
- [ ] Cross-company links to equipment, permits, requests, submissions, and compliance items are rejected.
- [ ] Files over 10 MB and disguised unsupported files are rejected. Large phone photos are compressed and remain readable.
- [ ] Duplicate uploads within one company do not create extra files. An amendment keeps the previous version.
- [ ] Viewing and downloading use only short-lived signed links. A signing failure in the library or `/portal-assist` produces an error and no public URL.
- [ ] Every new load analysis runs the full state route analysis, including when annual permits appear to cover every state.
- [ ] An annual permit covers a matching load. Expired, future, wrong-state, wrong-equipment, oversized, overweight, revoked, archived, and unconfirmed permits do not.
- [ ] Unknown limits and unknown dates produce **Needs review**.
- [ ] A permit that expires during a multi-day trip does not cover the whole trip. Time-zone boundaries are tested.
- [ ] A single-trip permit covers only its matching trip and is not reused as coverage after that trip is completed.
- [ ] A route that violates an annual permit's excluded roads is not marked covered. Any revised route receives a full new analysis.
- [ ] Coverage checks read structured data only and do not download PDFs.
- [ ] Users without document access can run existing route analysis without receiving private permit information.
- [ ] A compliance upload and a library upload use the same file, and one document can support multiple compliance items.
- [ ] Existing tests, new RLS and storage tests, lint, and the production build pass.

## 14. Questions for Andre

1. Should driver access start later as proposed, with read-only access to documents an Owner or Admin explicitly shares for the driver's assigned truck?
2. Should Permit Clerks be able to upload and view permits? This proposal gives them no access initially.
3. Is the suggested pilot allowance of 1 GB per company reasonable, and should it become part of customer pricing?
4. Is manual entry plus local extraction acceptable for launch, or do you want to evaluate a paid OCR service for scanned permits?
5. How long should old permits and compliance documents be kept? Until a decision, the library keeps them all.
