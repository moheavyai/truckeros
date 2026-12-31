# TruckerOS Compliance Bot — Version 1 Spec

**Status:** Proposed spec, for review. No code or database changes in this PR.  
**Date:** 2026-12-30  
**Scope:** Deadline tracking, alerts, and pre-filled actions for MoHeavy LLC, built so other carriers on TruckerOS can use the same feature.

## In plain words

TruckerOS will keep one private list of everything MoHeavy LLC has to renew, file, inspect, or pay for, covering the company, each truck and trailer, and each driver. Once a day it checks the dates and reminds you starting 90 days out, then again as each deadline gets closer. When you're ready, it prepares the information and opens the official website. **You always review, sign, file, and pay yourself.** TruckerOS never submits a filing or makes a payment.

## 1. Decisions and scope

Decided by Andre on December 30, 2026:

- Version 1 covers **deadline tracking, alerts, and pre-filled actions only**.
- Watching FMCSA and other agencies for rule changes (for example, new ELD or drug-testing rules) is **deferred**. See [Later](#11-later).

Other things outside v1: automatically submitting filings, paying fees, running Clearinghouse queries or driving-record checks, storing government portal passwords, and reading uploaded documents automatically.

This feature is a tracking aid. The deadline printed on the official notice, permit, license, or policy wins. Anything marked **verify** must be checked with the official source before it is used as a calculated deadline. Fees are not hard-coded.

MoHeavy LLC (Lamar, Missouri; USDOT 4494076; MC 1776943) is the trucking company. MoHeavy AI and Midwest Crane Laboratories are separate businesses. Their records are not part of the MoHeavy LLC seed.

## 2. Data layer

### 2.1 What gets tracked

Each item records who it belongs to (company, vehicle, or driver), the authority in charge, the due or renewal date, how often it repeats, its status, and its documents.

| Item | Belongs to | Authority | Timing | Repeats |
| --- | --- | --- | --- | --- |
| Unified Carrier Registration (UCR) | Company | UCR (base state) | Calendar-year registration. Registration generally opens October 1 of the year before. Remind before January 1 of the registration year. Confirm each year's dates and the fee bracket with [UCR](https://plan.ucr.gov/) (**verify** the 2027 dates). | Yearly, fixed calendar |
| BOC-3 (process agent) | Company | FMCSA | No fixed expiration. Keep on file and update when the process agent changes. Mark "needs update" by hand. | When something changes |
| MCS-150 biennial update | Company | FMCSA | Due by the last day of the month set by the **last** USDOT digit: 1 = January through 9 = September, 0 = October. The **next-to-last** digit sets the year: odd = odd years, even = even years. For USDOT **4494076**, the last digit is 6 and the one before it is 7, so the standard schedule gives **June 30, 2027**, then June 30, 2029. Also update when company information changes (timing and exceptions: **verify**). See note below. | Every 2 years, fixed calendar |
| IRS Form 2290, Heavy Highway Vehicle Use Tax | Each applicable truck | IRS | Tax year runs July 1 to June 30, for highway motor vehicles with a taxable gross weight of 55,000 lb or more. Due the last day of the month after first use in that tax year, so August 31 for vehicles first used in July. Can be filed as one return covering both trucks; still track each truck. Keep the stamped Schedule 1. Confirm the stepdeck is not separately subject to this tax (**verify**). | Yearly, fixed calendar |
| IFTA quarterly fuel tax return | Company | Missouri Department of Revenue, as IFTA base jurisdiction (**verify** Missouri is the base) | Q1 due April 30; Q2 due July 31; Q3 due October 31; Q4 due January 31. A weekend or legal holiday moves the deadline to the next business day. A return is generally required even for a quarter with no travel (**verify**). | Quarterly, fixed calendar |
| IFTA license and decals | Company for the license; each powered truck for decals | Missouri, as IFTA base jurisdiction (**verify**) | Yearly, for the calendar year. Two decals are issued per qualified motor vehicle (**verify** current Missouri instructions). | Yearly, fixed calendar |
| IRP apportioned plates | Each registered vehicle | Missouri, as IRP base jurisdiction (**verify**) | Use the expiration on the cab card or registration. Missouri sets the renewal date. Track separately if the stepdeck has its own registration. | Yearly, from new document |
| Annual DOT inspection | Each truck and the stepdeck | FMCSA | At least once every 12 months (49 CFR 396.17). | Every 12 months from the inspection date |
| CDL expiration | Each driver | State that issued the license | Date printed on the license. | From new document |
| Medical certificate | Each driver | FMCSA | Date printed on the certificate. Valid for up to 24 months; an examiner can issue a shorter one. | From new document |
| Drug & Alcohol Clearinghouse query | Each driver | FMCSA | At least once a year for each CDL driver subject to Part 382 (49 CFR 382.701). A driver starting a new job also needs a pre-employment query; can be added by hand. | Yearly from the last query |
| Motor vehicle record (MVR) review | Each driver | FMCSA | Obtain and review each driver's driving record at least once every 12 months (49 CFR 391.25). | Yearly from the last review |
| Drug and alcohol random testing | Company, plus each driver's enrollment | FMCSA | Covered drivers must be in a random testing program. A single-driver owner-operator generally joins a consortium (**verify**). Use the consortium agreement's renewal date; if there is none, set an internal review date and label it as internal. | Yearly or as the agreement says |
| Auto liability insurance | Company | Insurer; FMCSA for required liability filings | Date on the policy's declarations page. List covered vehicles in the notes or link a separate item if a vehicle has its own policy. | From new document |
| Cargo insurance | Company | Insurer | Date on the policy's declarations page. Whether cargo coverage is legally required, or only required by customers, depends on the operation (**verify**). | From new document |
| Kentucky KYU permit | Company | Kentucky | Only if MoHeavy runs in Kentucky. Enter dates from the license or state account. Filing frequency and renewal: **verify**. | Manual entry until verified |
| New Mexico weight-distance tax | Company | New Mexico | Only if MoHeavy runs in New Mexico. Filing frequency and renewal: **verify**. | Manual entry until verified |
| New York Highway Use Tax (HUT) | Company, with decals for each truck if needed | New York | Only if MoHeavy runs in New York. Filing frequency and renewal: **verify**. | Manual entry until verified |
| Oregon weight-mile tax | Company | Oregon | Only if MoHeavy runs in Oregon. Filing frequency and renewal: **verify**. | Manual entry until verified |
| Oversize / overweight permits | The truck, trailer, or company listed on the permit | State issuing the permit | Use the expiration printed on the permit. Single-trip permits do not repeat. Annual or blanket permits can repeat. If the permit gives an exact expiration time, store that time too. | One time, or yearly |

**Note on MCS-150:** FMCSA moved USDOT registration to its Motus system in May 2026. An FMCSA notice last updated September 10, 2026 says FMCSA [temporarily suspended enforcement of biennial updates](https://www.fmcsa.dot.gov/registration/temporary-suspension-biennial-update-requirement) for updates due on or after June 1, 2026. Keep tracking the standard date and **verify** the current requirement and filing website before launching this feature. This is a one-time check, not ongoing monitoring.

**Official sources for the other common rules:** [IRS Form 2290 instructions](https://www.irs.gov/instructions/i2290), [FMCSA registration](https://www.fmcsa.dot.gov/registration), [eCFR Title 49](https://www.ecfr.gov/current/title-49) (Parts 382, 390, 391, and 396), and [IFTA, Inc.](https://www.iftach.org/). Check every link when building.

For weekend and holiday deadlines, v1 shows the normal date and reminds early. The owner can enter an adjusted official date and record why. Never assume a legal extension without a source.

### 2.2 Existing TruckerOS records to reuse

Read from the TruckerOS Supabase project on December 30, 2026. Link to these records instead of creating duplicate companies, vehicles, or drivers.

| Existing table | How this feature uses it |
| --- | --- |
| `organizations` | The carrier. Provides name, USDOT, and MC. Every compliance row belongs to one organization. |
| `organization_memberships` | Decides who can see and change compliance records. |
| `equipment_profiles` | **Primary vehicle link.** Has an organization and holds VIN, year, make, model, unit number, plate, and registered weight. The MoHeavy organization already has tractor and trailer profiles here. |
| `tractors`, `trailers` | Optional vehicle links for carriers that use the older rig-builder tables. These were empty when checked. They have a `user_id` but no organization, so linking one requires the owner to confirm it belongs to that carrier. |
| `member_profiles`, `team_member_profiles` | Drivers. Use the same combined, de-duplicated roster as `docs/plans/roster-edit-matrix.md`. If a roster row is linked to a member profile, use the member profile only. |
| `permit_requests` | Optional link for an oversize permit, to read the route, states, and load dimensions. |
| `portal_submissions` | Optional link to an existing permit submission, including its permit number. Reading it does not complete a compliance item. |
| `state_permit_rules` | Existing reference for state oversize rules. No changes to this table. |

Details that affect setup:

- There are two organization records named "MoHeavy, LLC". Only one has USDOT 4494076 and MC 1776943. Seed only that one.
- The matching organization has 3 tractor profiles and 4 trailer profiles in `equipment_profiles`, while MoHeavy currently operates 2 trucks and a stepdeck. Ask Andre to pick the active ones instead of seeding every profile.
- The matching organization has one member profile with a driver name and a CDL expiration date. Offer that date during setup, without copying it into this repository.

**CDL dates:** `member_profiles.cdl_expiration` and `team_member_profiles.cdl_expiration` remain the main source for CDL expiration. When an owner renews or edits a CDL date on either screen, update both places in one database transaction through the existing permission checks. The daily job also compares the two and copies any change from the profile into the compliance item, recording it in the history. If the profile date is already different in a way that cannot be resolved automatically, show a notice and ask the owner to choose.

### 2.3 Proposed tables

The list of requirement types and their default timing lives in versioned app code. Users can also add a custom item.

| Table | Purpose |
| --- | --- |
| `compliance_items` | One row per tracked requirement. Holds the current cycle. |
| `compliance_cycles` | A saved record of each completed cycle, so past renewals stay available. |
| `compliance_documents` | Names and locations of uploaded licenses, policies, permits, and receipts. The files themselves go in a private storage area. |
| `compliance_alerts` | In-app notices and the delivery record for email and text messages. |
| `compliance_alert_preferences` | Each user's choice of email or text alerts for a carrier. |
| `compliance_actions` | A prepared form or worksheet and its review and completion steps. |
| `compliance_audit_log` | Who did what, and when. Cannot be edited by users. |
| `compliance_job_runs` | One record per carrier per daily job run, including failures. |

Fields on `compliance_items`:

- **Owner and subject:** organization, plus company, one vehicle, or one driver.
- **Requirement:** type, plain-language title, authority type (FMCSA, IRS, state, UCR, insurer, other), authority or state name, and official link.
- **Dates:** due date, optional exact expiration time, period start and end, and whether the date is a legal deadline or an internal reminder.
- **Recurrence:** none, quarterly fixed, yearly fixed, every 2 years fixed, 12 months after completion, or new document date.
- **Applicability:** applies, needs review, or does not apply. Marking an item as not applicable requires a short reason.
- **Status:** active, submitted and waiting for approval, completed, or archived. Urgency (due soon, overdue) is calculated separately from the date. An unknown date shows as "Needs a date", never as compliant.
- **Notes and checks:** notes, source reference, whether the rule still needs verification, and who last confirmed it.

### 2.4 Access and privacy

- Turn **row-level security (RLS)** on for every new table. RLS is the database rule that limits which rows each user can read or change.
- Signed-out visitors get no access.
- In v1, only a signed-in **Owner** or **Admin** of that specific carrier, according to `organization_memberships`, can read and manage its compliance records. Default deny for Drivers, Permit Clerks, and Viewers, because these records include medical, license, and drug-testing information. Access for other roles is an open question.
- Each carrier's data stays separate. MoHeavy AI does not get access through this feature.
- A database trigger checks that every linked vehicle, driver, permit, document, and action belongs to the same carrier.
- The daily job uses the server-only admin connection, which bypasses RLS. It must only process the carrier it is working on. Never expose that connection to the browser.
- Documents use a dedicated **private** storage bucket with matching storage policies. Allow PDF, JPG, and PNG files up to 10 MB. Do not reuse the existing portal password storage.
- Do not store Social Security numbers, bank details, portal passwords, or drug-test results. For Clearinghouse and testing items, store only that the check happened and the date.
- Pre-filled forms read the EIN, CDL number, and similar details from existing profiles only when needed. Mask them on screen by default, and do not save full copies in the audit log.
- Archive items instead of deleting them. Retire or reassign linked compliance items before considering removal of a vehicle or driver; the database blocks deletion while compliance history still refers to that record.

### 2.5 Migration sketch

**Sketch only. Do not run as-is.** Put the final file at the next free number, likely `supabase/migrations/056_compliance_bot_v1.sql`. Numbers 054 and 055 already exist in the live database even though they are not on `main` in this repository. Before applying any migration, reconcile those files, review the result, and get Andre's approval. Nothing in this PR changes the database.

```sql
-- SKETCH ONLY: not a runnable migration.
create table public.compliance_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  subject_type text not null check (subject_type in ('company','equipment','tractor','trailer','member','team_member')),
  equipment_profile_id uuid references public.equipment_profiles(id) on delete restrict,
  tractor_id uuid references public.tractors(id) on delete restrict,
  trailer_id uuid references public.trailers(id) on delete restrict,
  member_profile_id uuid references public.member_profiles(id) on delete restrict,
  team_member_profile_id uuid references public.team_member_profiles(id) on delete restrict,
  permit_request_id uuid references public.permit_requests(id) on delete restrict,
  portal_submission_id uuid references public.portal_submissions(id) on delete restrict,
  requirement_type text not null,
  title text not null,
  authority_type text not null check (authority_type in ('FMCSA','IRS','state','UCR','insurer','other')),
  authority_name text,
  jurisdiction text,                     -- e.g. 'MO', 'KY'
  due_date date,
  expires_at timestamptz,                -- only when the permit states an exact time
  period_start date,
  period_end date,
  due_date_kind text not null default 'official' check (due_date_kind in ('official','internal')),
  recurrence text not null default 'none' check (recurrence in
    ('none','quarterly','annual','biennial','twelve_months_from_completion','from_new_document')),
  cycle_number integer not null default 1,
  applicability text not null default 'needs_review' check (applicability in ('applies','needs_review','not_applicable')),
  status text not null default 'active' check (status in ('active','awaiting_approval','completed','archived')),
  needs_verification boolean not null default true,
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  source_note text,
  official_url text,
  notes text,
  seed_key text,
  version integer not null default 1,    -- prevents two people overwriting each other
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, seed_key),
  check (
    (subject_type = 'company' and num_nonnulls(equipment_profile_id, tractor_id, trailer_id, member_profile_id, team_member_profile_id) = 0)
    or (subject_type <> 'company' and num_nonnulls(equipment_profile_id, tractor_id, trailer_id, member_profile_id, team_member_profile_id) = 1
        and case subject_type
          when 'equipment' then equipment_profile_id is not null
          when 'tractor' then tractor_id is not null
          when 'trailer' then trailer_id is not null
          when 'member' then member_profile_id is not null
          when 'team_member' then team_member_profile_id is not null
          else false end)
  )
);
create index on public.compliance_items (organization_id, status, due_date);

-- Other tables use a composite (item_id, organization_id) foreign key to
-- compliance_items (id, organization_id), so children cannot cross carriers.
create table public.compliance_cycles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  item_id uuid not null,
  cycle_number integer not null,
  due_date date,
  completed_on date not null,
  completed_by uuid not null references auth.users(id),
  confirmation_reference text,
  notes text,
  unique (item_id, cycle_number),
  foreign key (item_id, organization_id) references public.compliance_items(id, organization_id)
);

create table public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  item_id uuid not null,
  cycle_number integer not null,
  storage_path text not null unique,     -- <organization_id>/<item_id>/<random file id>
  display_name text not null,
  content_type text not null,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  foreign key (item_id, organization_id) references public.compliance_items(id, organization_id)
);

create table public.compliance_alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  item_id uuid not null,
  cycle_number integer not null,
  due_date date not null,
  threshold text not null,               -- '90','60','30','7','needs_date','overdue:<week number>'
  channel text not null check (channel in ('in_app','email','sms')),
  recipient_user_id uuid not null references auth.users(id),
  delivery_status text not null default 'pending' check (delivery_status in
    ('pending','sending','sent','failed','skipped','cancelled')),
  attempts integer not null default 0,
  sent_at timestamptz,
  read_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (item_id, cycle_number, due_date, threshold, channel, recipient_user_id),
  foreign key (item_id, organization_id) references public.compliance_items(id, organization_id)
);

create table public.compliance_alert_preferences (
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id),
  email_enabled boolean not null default false,
  sms_enabled boolean not null default false,
  sms_consent_at timestamptz,
  primary key (organization_id, user_id)
);

create table public.compliance_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  item_id uuid not null,
  cycle_number integer not null,
  item_version integer not null,
  state text not null default 'draft' check (state in
    ('draft','confirmed','handed_off','recorded','cancelled','superseded')),
  prepared_fields jsonb not null default '{}'::jsonb,  -- only non-sensitive fields; see 2.4
  official_url text not null,
  created_by uuid not null references auth.users(id),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  recorded_at timestamptz,
  created_at timestamptz not null default now(),
  check (state not in ('confirmed','handed_off','recorded')
         or (confirmed_by is not null and confirmed_at is not null)),
  foreign key (item_id, organization_id) references public.compliance_items(id, organization_id)
);

create table public.compliance_audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id),
  item_id uuid,
  actor_type text not null check (actor_type in ('user','daily_job')),
  actor_user_id uuid references auth.users(id),
  event text not null,                   -- created, edited, prepared, confirmed, completed, ...
  details jsonb not null default '{}'::jsonb, -- changed field names; no sensitive values
  created_at timestamptz not null default now()
);

create table public.compliance_job_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  local_date date not null,
  status text not null check (status in ('running','succeeded','failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error_summary text
);

-- Every table gets RLS. Repeat the policy pattern for all eight.
do $$
declare t text;
begin
  foreach t in array array[
    'compliance_items','compliance_cycles','compliance_documents','compliance_alerts',
    'compliance_alert_preferences','compliance_actions','compliance_audit_log','compliance_job_runs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Helper: direct Owner/Admin membership only. Lock search_path and grant
-- execute only to authenticated users and the server.
create function public.compliance_can_manage(org uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = org
      and m.user_id = (select auth.uid())
      and (m.role in ('Owner','Admin') or m.is_primary_owner)
  );
$$;

-- Example read policy; create an equivalent for each table.
grant select on public.compliance_items to authenticated;
create policy compliance_items_read on public.compliance_items
  for select to authenticated
  using (public.compliance_can_manage(organization_id));

-- Remaining write rules, to finish in the real migration:
-- 1. Direct insert/update only on compliance_items and alert preferences,
--    with both USING and WITH CHECK requiring compliance_can_manage(organization_id).
--    Preferences also require user_id = auth.uid(). Alerts: recipient-only reads
--    and a narrow way to mark one's own alert read.
-- 2. Job runs, alert creation, cycles, documents registration, actions, and audit
--    writes happen only through server code or restricted database functions
--    that recheck the signed-in user's membership.
-- 3. No user insert, update, or delete on compliance_audit_log.
-- 4. Grant the server role only the access the daily job needs.
-- 5. Add triggers enforcing same-carrier links, incrementing version, and writing audit entries.
-- 6. Create the private document bucket and enable matching storage.objects
--    policies for select, insert, and archive; no public read policy.
```

## 3. Daily scheduler

**Proposed choice: Vercel Cron**, once per day. Vercel's free Hobby plan supports daily cron jobs, so no plan upgrade is needed. Supabase `pg_cron` is the alternative. It is available in the TruckerOS database but was not enabled when checked, and it would also need a way to call the app to send email. Only one scheduler should send alerts.

Add this to the existing `vercel.json`, keeping the current build command:

```json
{
  "crons": [
    { "path": "/api/cron/compliance", "schedule": "0 13 * * *" }
  ]
}
```

- Vercel uses UTC. This schedule runs sometime between 7:00 and 8:00 AM Central in winter, and between 8:00 and 9:00 AM Central in summer, because Hobby jobs can run anywhere within the scheduled hour.
- Run only in production. Preview sites must not send real reminders.
- Protect the endpoint with a server-only secret. Vercel sends it as a Bearer token when `CRON_SECRET` is set; reject any request without the correct value.
- Calculate "today" using the calendar date in **America/Chicago**, not UTC. Store ordinary due dates as plain dates so the time zone cannot shift them.

Each run:

1. Sync CDL dates from the existing driver profiles.
2. For every active item, and every item submitted and waiting for approval, calculate the days until the due date.
3. Save and display the current urgency.
4. Create any reminders that have not already been created.
5. Send one summary email per recipient if email is enabled and there are new reminders.
6. Record whether the run succeeded.

| Days until due | Display |
| --- | --- |
| More than 90 | Current |
| 61 to 90 | Due within 90 days |
| 31 to 60 | Due within 60 days |
| 8 to 30 | Due within 30 days |
| 1 to 7 | Due within 7 days |
| 0 | Due today |
| Less than 0 | Overdue |

- Send a reminder when an item enters the **90, 60, 30, and 7 day** windows, and when it becomes **overdue**. An item is not overdue on its due date. For a permit with an exact expiration time, it becomes overdue after that time.
- **Overdue repeat:** send another reminder once a week while the item remains overdue.
- **Catch-up:** if a new item is already within 20 days, or a daily run was missed, send only the most urgent current reminder. Do not send all the earlier ones at once.
- **No duplicates:** the unique key on `compliance_alerts` prevents the same reminder from being created twice for the same person. Use a lock so two runs for the same carrier cannot overlap.
- **Missing dates:** if an applicable item has no date, show it under "Needs attention" and create one in-app notice. Items marked "needs review" for applicability stay on the setup list. Items marked "does not apply", archived, or completed get no reminders. BOC-3 gets a notice only if someone marks it as needing an update.
- **Immediate updates:** recalculate urgency when an item is saved and when a screen loads, so the screen is correct between daily runs. Creating the reminder itself can wait until the next daily run.
- **Failures:** show a plain notice on the compliance dashboard if the last successful daily check is more than 36 hours old. An Owner can tap "Check dates now"; this action requires sign-in and a rate limit and uses the same duplicate protection.
- Items in "submitted and waiting for approval" keep reminding until the owner records approval or uploads the new document and marks the item complete.

## 4. Alerts

**In TruckerOS (required for v1):**

- A **Compliance** card on `/dashboard` showing counts for overdue, due within 30 days, and needs attention, plus the next five items. Link to the full compliance page.
- A list of notices on the compliance page, each linking to its item. Users can mark a notice as read. Marking it read does not complete the item.
- Once an item is completed, its old notices are resolved automatically.

**Email:**

- One daily summary per recipient, grouping all new reminders. Default recipient is the carrier's Owner.
- TruckerOS currently has only placeholder code for invitation email and texts (`lib/invite-notifications.ts`); it does not actually send those messages. Do not treat that code as working email delivery.
- First check whether an existing free email service or mail account can be used without a new cost. If none is available, launch with in-app notices and show email as "Not set up yet". Any paid email service needs Andre's approval.

**Text messages:**

- Text is an **optional** channel that needs a text-messaging provider. No provider is chosen here, and none should be added without Andre's approval and a cost check.
- Leave text messages off by default. If enabled later, require the recipient to opt in and allow them to stop texts.
- Possible later use: texts only for 7-day and overdue items.

**Delivery rules:**

- Email and text messages contain only minimal information, such as "3 compliance items need attention" and a link to sign in to TruckerOS. Do not include license numbers, medical details, or attachments.
- Check that the recipient is still an Owner or Admin before sending.
- Retry failed sends on the next daily runs, up to three attempts. Use the provider's duplicate-prevention support where available. Show delivery failures in the app without exposing technical error details.
- A user can snooze a notice for up to 7 days, with a reason. Snoozing never hides an overdue item from the dashboard and never extends the legal deadline.

## 5. Pre-filled actions

The action layer prepares paperwork. **It never files, submits, signs, or pays on its own.** These are legal acts for MoHeavy LLC.

In v1, assume most government and insurance websites cannot receive pre-filled data through a link. Prepare a worksheet inside TruckerOS with copy buttons and a printable or downloadable copy, then open the official website separately. If a PDF form supports filling in fields, TruckerOS may generate a draft PDF marked "Draft". Do not automate logins or browser submissions.

Steps:

1. **Prepare.** The user taps "Prepare renewal" on an item.
2. **Review.** TruckerOS shows the fields, where each value came from, any missing information, and what documents to have ready. The user can correct values for this draft.
3. **Confirm.** The signed-in user ticks "I reviewed this information" and taps "Confirm and continue". This confirms the prepared draft only. It does not file anything.
4. **Hand off.** TruckerOS opens the official website. The user signs in there, enters or uploads the information, signs, submits, and pays on that site.
5. **Record the result.** Back in TruckerOS, the user chooses "I submitted it, waiting for approval" or "Mark complete", and can add a confirmation number and upload proof.

| Action | Prepared information | Hand-off |
| --- | --- | --- |
| UCR | Company name, USDOT, MC, address, contact, registration year, and the number of power units counted from selected active trucks (the stepdeck is not a power unit). Ask the user to confirm the fleet count, since the fee basis may differ (**verify**). | Official UCR registration website |
| IRS Form 2290 | Company name, address, tax year, and for each selected truck: VIN, first-use month, and taxable gross weight. Taxable gross weight is often different from the truck's registered weight, so ask the user to enter it rather than copying the registered weight as fact. | IRS Form 2290 page, or a downloadable draft for an e-file provider the user chooses |
| MCS-150 | Company details, USDOT, MC, and counts of active trucks and drivers. Ask for mileage only if the user provides it. | Current FMCSA registration system (**verify** Motus link) |
| BOC-3 | Company details and a reminder to contact the current process agent. | FMCSA information page |
| IFTA | Company details, quarter, and a blank summary for miles and fuel by state unless the user enters them. | Missouri revenue website (**verify** link) |
| IRP, inspections, insurance, driver checks, state permits | The relevant company, vehicle, or driver details, plus a checklist. For oversize permits, reuse dimensions and route from the linked permit request. | Official state website, insurer, inspection shop, or FMCSA Clearinghouse |

**How Form 2290 filing works (decided Dec 30, 2026).** TruckerOS prepares the return but never files it. The IRS accepts e-filed 2290s only through IRS-authorized e-file providers (for example ExpressTruckTax or Tax2290), and becoming an authorized transmitter ourselves is a long approval and testing process that isn't worth it for a small fleet. So the flow is:

1. TruckerOS fills in what it already knows: MoHeavy's EIN, name and address, tax year, and for each truck its VIN, first-use month and taxable gross weight (entered or confirmed by the user), and shows the estimated tax.
2. The user picks an e-file provider and TruckerOS hands off the data, as a download or by prefilling the provider's form where it supports that. The user reviews, pays the tax and the provider's fee (typically about $10 to $20 per return, **verify**), and submits there.
3. When the IRS accepts the return, the provider returns the stamped Schedule 1, usually within minutes. The user uploads it (or a later version pulls it in automatically), TruckerOS attaches it to each truck, marks the item complete, and schedules next year's reminder ahead of August 31.

**In-app filing through a partner API (decided Dec 30, 2026).** The goal is for the whole 2290 flow to happen inside TruckerOS, like a short assistant session, instead of sending the customer off to another website. Plan:

- Launch with one e-file partner that offers a 2290 API. First choice: [ExpressTruckTax API](https://developers.expresstrucktax.com/) (IRS-authorized, sandbox available, custom pricing). Andre approved reaching out to them for sandbox access and pricing.
- The customer never logs into the provider. Filings run under the TruckerOS partner account, with each customer's business and returns kept separate on the provider's side.
- Inside TruckerOS the customer reviews the pre-filled return, sees the tax and fees, picks a payment method the provider supports for the IRS payment (for example EFTPS, direct debit, or card, **verify**), and clicks Submit. That click is the only thing that files; the bot never submits on its own.
- TruckerOS polls or receives the IRS status, stores the stamped Schedule 1 on each truck, marks the item complete, and schedules next year.
- Fallback: "File on another provider's site" stays as a manual option, with a downloadable data summary.
- Not doing: driving a provider's website with the customer's own login. It breaks when the site changes, means storing customers' tax-account passwords, and likely violates the provider's terms.
- Later: add a second API partner (for example TaxBandits) only if customers ask for a choice.
- Open questions for the partner: pricing per return, who is the "transmitter" of record, payment options, how the Schedule 1 is delivered, and what customer consent and identity checks are required.


Rules:

- If the underlying item changes after confirmation, mark the draft as out of date and require a new review and confirmation.
- Double-clicking a button must not create duplicate completed cycles.
- Only a signed-in Owner or Admin using the website can confirm. The daily job, automated assistants, and API keys cannot confirm, complete, or submit anything. Do not expose confirmation through the MCP or agent API in v1.
- Completing a cycle saves it to history and, in the same transaction, starts the next cycle:
  - **Fixed calendar items** (UCR, quarterly IFTA, yearly 2290, MCS-150) move to the next scheduled period. Do not silently skip an earlier uncompleted period.
  - **Inspections, MVR reviews, and Clearinghouse queries** move to 12 months after the actual completion date.
  - **CDL, medical certificate, insurance, and IRP** use the new expiration date entered by the user. If unknown, show "Needs a date".
  - **Single-trip permits** become completed.
- Ask for proof when completing an item. If proof is not available, allow completion with a written reason, which is recorded in the history.
- Use only a saved list of trusted official links. If the user adds a link to a custom item, show the full website address and label it as a user-added link.

**Audit log:** record creating, editing, archiving, and restoring items; uploading and archiving documents; preparing and editing drafts; confirming drafts; opening the official website from TruckerOS; cancelling drafts; recording submissions; completing cycles; changing alert preferences; and daily job results. Each entry shows the person or the daily job, the time, and what changed. Write the entry in the same transaction as the change whenever possible. Users cannot edit or delete history.

## 6. Version 1 screens

Follow `DESIGN.md` and `RULES.md`: light layout, Geist font, text at least 12px, existing spacing and corner sizes, color only for real statuses, paired with words. Use `InlineNotice` for messages, never browser pop-ups. Give every form field a visible label. Show plain errors. Work on desktop and on a phone, since Andre may check from the truck.

### 6.1 Compliance dashboard — `/compliance`

- Top summary: **Overdue**, **Due within 30 days**, **Needs attention** (missing dates, unverified applicability, or unconfirmed rules), and **Current**. Use these as filters.
- List columns: item, who it applies to (company, truck, trailer, or driver), authority, due date, and status. On a phone, show each row as a card.
- Sort overdue first, then by nearest due date.
- Filters for company / vehicles / drivers, authority, and status, plus a search box.
- "Add item" button.
- Notices section with unread reminders, and a small alert-settings area for email and text preferences.
- First visit: a setup checklist that lets the owner choose active vehicles and drivers and enter missing dates.
- Empty state: "No compliance items yet. Start setup or add an item."
- Add a **Compliance** link to the main navigation, visible only to Owners and Admins.

### 6.2 Item detail — `/compliance/[id]`

- Show the item name, subject, authority, due date, repeat rule, status, and a short plain-English explanation.
- Show a notice if the rule or date still needs to be verified.
- Actions: **Prepare renewal** (primary), **Mark complete**, **Edit**, and **Archive**.
- Sections: documents, prepared drafts, past cycles, reminders sent, and history.
- For permits linked to a permit request or portal submission, link back to that record.

### 6.3 Add and edit — `/compliance/new` and `/compliance/[id]/edit`

- Choose the item type first. Fill in the usual authority, repeat rule, and suggested due date where the rule is known.
- Choose company, vehicle, or driver from existing TruckerOS records. If a vehicle or driver is missing, link to the existing equipment or profile page.
- Enter or confirm the due date, authority, repeat rule, notes, and documents.
- Set whether the item applies.
- Allow editing of any suggested date. Changing a suggested official date asks for a short reason.
- Save and cancel buttons. If someone else changed the item in the meantime, keep the user's entries and ask them to review the latest version.
- Archiving asks for confirmation inside the page and can be undone.

All user-facing compliance API routes require a signed-in user, check membership for the selected carrier, and apply rate limits to writes, uploads, and draft preparation.

## 7. Starting data for MoHeavy LLC

This is a setup template. **It has not been loaded into the database.** Keep any actual personal dates, VINs, license numbers, and documents out of this public repository.

Find the organization by `usdot_number = '4494076'` and `mc_number = '1776943'`. Stop if there is not exactly one match. Fill company details only where they are already known; do not overwrite existing organization data.

The setup screen shows the template and lets Andre choose:

- The **2 active trucks**.
- The **1 active stepdeck**.
- The **active drivers**, starting with the driver profile linked to that organization.

Then create items only for the chosen records. Use a unique `seed_key` so running setup again does not duplicate items or overwrite anything Andre edited.

| Seed item | Count | Initial date and state |
| --- | --- | --- |
| UCR | 1 company | Next calendar-year registration; ask Andre whether the current and upcoming years are already registered. |
| BOC-3 | 1 company | No expiration; needs review until Andre confirms the process agent is on file. |
| MCS-150 biennial update | 1 company | Suggested June 30, 2027, based on USDOT 4494076; **verify**, including any earlier update still outstanding. |
| IFTA quarterly return | 1 company | Next quarterly deadline; ask about any past unfiled quarters and create those only if Andre says they are missing. |
| IFTA license | 1 company | Suggest December 31 for the current calendar year; **verify**. |
| IFTA decals | 2 trucks | Same suggested yearly schedule; **verify**. |
| IRS Form 2290 | 2 trucks | Suggest August 31; confirm each truck's taxable gross weight and whether the current tax year is paid. |
| IRP apportioned plates | 2 trucks, plus the stepdeck if it has IRP | Needs a date from each registration. |
| Annual DOT inspection | 2 trucks and 1 stepdeck | Needs the last inspection date. |
| CDL, medical certificate, Clearinghouse query, MVR review | 4 items per active driver | Offer the existing CDL expiration; all others need dates. |
| Drug and alcohol random testing pool | 1 company, plus 1 enrollment item per active driver | Needs the consortium name and renewal or review date. |
| Auto liability insurance | 1 company | Needs a date from the policy. |
| Cargo insurance | 1 company | Needs a date from the policy. |
| Kentucky KYU, New Mexico, New York HUT, Oregon weight-mile | 4 company items | Needs review. Ask which states MoHeavy travels through; turn each on or mark it as not applicable. |
| Oversize permits | None created automatically | Add one per actual permit, optionally from an existing permit request. |

No fees, policy numbers, or unknown expiration dates are invented. Until Andre confirms a rule that is marked **verify**, keep the verification notice on that item.

## 8. Acceptance checklist

Use fictitious test data for automated tests.

- [ ] An Owner can add, edit, view, archive, and restore company, vehicle, and driver items.
- [ ] Items link to existing organization, equipment, and driver records without creating duplicates.
- [ ] MoHeavy setup uses only the organization matching USDOT 4494076 and MC 1776943, and lets Andre choose the active vehicles and drivers.
- [ ] Running setup twice creates no duplicates and does not overwrite edits.
- [ ] USDOT 4494076 suggests June 30 of odd years for MCS-150. Other last digits produce the correct months.
- [ ] Items with unknown dates show "Needs a date" and are never shown as current.
- [ ] With fixed test dates, reminders are created at 90, 60, 30, and 7 days and when overdue, including across daylight saving changes and year end.
- [ ] Running the daily job twice on the same day creates no duplicate reminders.
- [ ] A missed daily run sends only the most urgent current reminder.
- [ ] Completing a recurring item saves the past cycle, resolves old reminders, and creates the correct next cycle. Completing a single-trip permit closes it.
- [ ] Updating a CDL date in either the profile or the compliance screen keeps both consistent and respects existing profile permissions.
- [ ] The dashboard card and compliance list show the same counts and link to the right items.
- [ ] If email or text is not set up, in-app notices still work and the app says clearly that outside messages are off.
- [ ] Text messages remain off unless a provider is configured and the user opts in.
- [ ] UCR and 2290 drafts show the correct saved information and flag missing fields.
- [ ] A user must review and confirm a draft before continuing. Changing the item after confirmation requires another review.
- [ ] No code path in the daily job, user interface, or API submits a filing or payment to an outside agency.
- [ ] Automated assistants and API keys cannot confirm or complete a compliance action.
- [ ] Every important change appears in the history, and users cannot alter that history.
- [ ] RLS is enabled on every new compliance table. Signed-out users, drivers and viewers, and users from another carrier cannot read or change the records or documents.
- [ ] The database rejects links to a vehicle, driver, or permit belonging to another carrier.
- [ ] Requests to the daily job without the correct secret are rejected.
- [ ] All screens work at phone width, and every input has a label. Errors use plain language through `InlineNotice`.
- [ ] Existing tests, lint, and the production build pass, and Andre has walked through the preview with test data.

## 9. Phased build plan

Each phase is a separate PR. Never push directly to `main`. No paid plan upgrades.

| Phase | Work | Done when |
| --- | --- | --- |
| 0. Agree on the spec | Andre reviews this document and answers the open questions. Verify items marked **verify** against official sources. | Spec approved and rule details confirmed or left as manual dates. |
| 1. Records and screens | Add the migration with RLS, private document storage, audit log, and the three screens. Add MoHeavy setup. Test locally first. | Acceptance checks for records, screens, and access pass. Apply the migration to the live database only with Andre's approval. |
| 2. Daily checks and in-app alerts | Add the daily Vercel job, reminder rules, dashboard card, and notices list. | Reminder timing, catch-up, duplicate prevention, and job security checks pass. |
| 3. Pre-filled actions | Add UCR and 2290 drafts first, then the remaining item types, confirmation steps, and cycle completion. | Both example workflows pass, and no filing or payment can be sent automatically. |
| 4. Email and launch | Connect email if a free or already-approved option exists, run a full review, and have Andre enter real dates. | Andre signs off and turns reminders on for MoHeavy. |
| Optional add-on | Add text messages if Andre wants them. | Andre approves a provider and its cost; users opt in. |

## 10. Open questions

1. Which saved equipment profiles are MoHeavy's two active trucks and the stepdeck? There are more saved profiles than currently operating vehicles.
2. Which people drive for MoHeavy, and does Jerome or anyone else need to see these records? Should drivers be able to see their own license and medical dates?
3. Is Missouri the base state for IFTA and IRP?
4. Which states do the trucks regularly run in, especially Kentucky, New Mexico, New York, and Oregon?
5. Who handles UCR, IFTA, and Form 2290 today: Andre, an accountant, or another service?
6. Which email address should receive compliance reminders? This is trucking business, so it may differ from the MoHeavy AI address.
7. Is an existing email service available for reminders, or should v1 launch with in-app notices only?
8. Do you want text messages enough to consider paying for a provider later?
9. Should another Owner or Admin besides Andre be allowed to confirm prepared filings?
10. Is 7:00 to 9:00 AM Central a good time for the daily check?
11. How long should old documents be kept? Some records have minimum retention periods (**verify** by record type). V1 will keep archived documents until a retention rule is agreed.

## 11. Later

- **Regulatory change monitoring (explicitly deferred):** watching FMCSA and other agencies for changes to rules, such as ELD or drug-testing policies, and flagging those changes to the user. Not part of version 1.
- Automatic reading of dates from uploaded documents.
- Calendar export or calendar sync.
- Direct, officially supported connections to filing services, still requiring a person to confirm every filing and payment.
- Separate driver or permit-clerk views.
