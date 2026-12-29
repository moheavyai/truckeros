# TruckerOS Design Guide

## Visual Direction
Restrained, high-contrast light operations UI for heavy-haul dispatchers and drivers. Black, white, and neutral grays with semantic color reserved strictly for real statuses (permit required, escort warning, legal/clear).

## Color Tokens (Light Mode Only)
- **Primary Action**: `#000000` (`bg-black text-white`, hover `bg-gray-900`)
- **Surface**: `#ffffff` cards on `#f9fafb` (`bg-gray-50`) page canvas
- **Borders**: `border-gray-200` (cards), `border-gray-300` (inputs & secondary buttons)
- **Typography**: `text-gray-900` primary, `text-gray-600` secondary

## Typography & Spacing
- **Fonts**: `Geist` (`--font-geist-sans`) for UI; `Geist Mono` (`--font-geist-mono`) for coordinates, weights, dimensions, and plate/USDOT fields.
- **Minimum readable font size**: `12px` (`text-xs`) across all HTML UI (no 9–11px body/helper copy).
- **Spacing**: 4px grid (`p-4`, `p-6`, `gap-3`, `gap-4`, `space-y-4`).
- **Corner radii (2-radius system)**:
  - `rounded-lg` (8px) for cards, modals, and panels
  - `rounded-md` (6px) for inputs, buttons, and badges
  - Avoid mixing `rounded-xl` and `rounded-2xl` on new components.

## Feedback & Accessibility
- Use `useInlineNotice` + `<InlineNotice />` instead of `window.alert()`.
- Every form control must have a connected `<label htmlFor>` (never rely on `placeholder` alone).
- Never surface internal engineering strings (Supabase bucket names, env var names) to end users.

## Design Decision Log
| Decision | Options Considered | Chosen & Why |
| --- | --- | --- |
| Route analysis URL | Keep `/permit-test` vs. rename to `/route-analysis` with redirect | Rename primary route to `/route-analysis` and keep `/permit-test` as a redirect preserving query params so bookmarks and links keep working. |
| Alert replacement | Third-party toast library vs. lightweight `InlineNotice` hook/component | Zero-dependency accessible `InlineNotice` (`role="alert"` / `aria-live`) avoids adding dependencies while removing all 46 browser pop-up alerts. |
