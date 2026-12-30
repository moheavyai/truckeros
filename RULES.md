# TruckerOS Standing Rules

1. **Auth & rate limit on every expensive API**: `/api/analyze-permit`, `/api/optimize-route`, `/api/geocode`, and `/api/loads` must verify a signed-in user (cookie or Bearer token) and enforce rate limits.
2. **No browser `alert()`**: Use `useInlineNotice` + `<InlineNotice />` for user feedback.
3. **Accessible labels**: Connect `<label htmlFor>` to every form field; never rely on `placeholder` alone.
4. **Plain human errors**: Never show Supabase bucket names, env var names, or raw stack details in customer-facing screens.
5. **Typography**: Always use `var(--font-geist-sans)` (never Arial). Keep HTML UI text at least `12px` (`text-xs`).
6. **Consistent radii & spacing**: Stick to `rounded-lg` for containers, `rounded-md` for controls, and the 4px spacing scale.
7. **No leftover files**: Delete `.bak` files and one-off scripts before committing.
8. **PR workflow**: Open a PR for review rather than pushing directly to `main` when collaborating across machines.
