# Keari — Interaction guide

This is a low-fidelity navigation and workflow guide, not a pixel-perfect design or an instruction to copy Kapo. Prioritise a useful, consistent and accessible interface. Use project/product language consistently. Build actual user interactions rather than placeholder controls.

## Navigation

- **Projects**: board and priority list are alternate views of the same visible projects; filters, capture action and archive. Use order and status independently.
- **Wishlist**: compact shared view of visible projects with the intended or preferred product(s), buying preference, available offers/price and purchase action.
- **Research inbox**: actionable findings and monitoring issues. May be a filtered feed under Activity initially; one service, not a second project board.
- **Activity**: recent visible comments/changes/runs, filters; link back to target.
- **Settings**: personal settings, admin accounts/roles, agent credentials and integrations, price defaults. Only authorised controls shown; server still checks permissions.

### Projects and quick capture

Board cards show title, useful product or project image when present, candidate summary, price/target if available, whether attention is needed, and optionally waiting reason. Do not overload cards with redundant counters/badges. Accessible alternative to dragging: move status menu and rank controls/list. Drag across columns updates status only; within-column rank changes are explicit (or disabled in favour of global list). Never unintentionally change priority of a card merely dropped into another column. Server order is authoritative, optimistic UI only if errors can be restored. Filtered users see only authorised projects/preferences, not inaccessible order gaps.

Quick capture needs only a name/title or product URL. Distinguish "I found a product" vs "I want to research a purchase" when useful; URL default creates project + candidate. Optional name, notes, wishlist, price and monitor toggle can be filled later. If URL inference fails, retain the capture and show enrichment problem. No blocking spinner for long-running research. On phones, quick capture and wishlist are key workflows; board may scroll horizontally or use list, with non-drag alternatives.

## Project detail

Header: project title, current workflow stage, global priority affordance, optional budget/blocker; show explicit completed/archived state. Tabs or grouped sections:
1. Overview: description, current candidates, summary of latest accepted prices/attention, wishlist intent and quick actions.
2. Requirements: MoSCoW groups, drag/reorder or accessible move controls, optional expected value, edit/reason field. Requirements are text, not criteria formulas.
3. Products: candidate list with selection status, conflict/unknown indicator, suggested flag or origin, and relevant current comparable offer. Select products to compare; allow rejected ones.
4. Compare: toggle Requirements / Specifications. Keep candidate selection across tabs. Rows are requirements or independent spec fields. Requirement cells editable, optional notes, human/AI suggestion distinguished, Must conflict visually clear without only using color. Unknown/partial/stale not green. Specification cells show values/units, source access, unknown and conflicting facts. Link duplicate field labels manually (preserve originals), filter differences/fields when helpful; no score, no auto-sort by best.
5. Activity: chronological decision/comments/change events; filter/group runs; reason optional in significant change UI.

For one-product projects, surface the product and offers without forcing extra navigation or displaying empty research forms. Adding an alternative or requirement expands the workspace naturally.

## Product detail

Name/variant, status, direct project link, optional image; tabs/sections for facts and evidence, qualification, reviews, offers/price history, activity. Product status is not a Kanban card status. Allow edits without changing project status. Show source near relevant claims and conflicting evidence; bookmark reviews with a relevant summary. Agent proposals are clearly labelled and editable/accept/dismiss, never represented as a user decision until explicitly accepted.

Offer panel:
- List seller, URL, variant/condition, current accepted price (currency), shipping if known, last accepted and last check, availability, monitoring state, extraction status.
- Price graph compares compatible offers on time axis. Preserve gaps, show pending separately if shown, never interpret failure as zero.
- Add/edit URL or manual price; monitor toggle; check now / request verification where permitted. Show extraction failure and review actions, not raw browser internals unless needed for troubleshooting.
- A product may have an optional user-defined target price; show it and target-crossing alert settings when enabled. Historical lows must be based on comparable accepted observations. If evidence exists, expose it near verification status.
- Authentication errors, stuck jobs and unavailable agent must be clear, retryable, and not prevent manual management.

## Wishlist and purchase registration

Partner view should be much simpler than research workspace: product title/variant, preference (exact/alternatives/undecided), selected current offer links, and mark as purchased. A project may appear once with several intended products. If no selection, indicate still deciding rather than treating all candidates as desired gifts.

Record quantity (default 1), time and optional actual price, currency and retailer. Allow physical store purchase without offer. After recording: display bought state and offer optional explicit complete-project and pause-monitoring operations (select appropriate scope, explain which monitors will pause). Do not apply those effects to other products/projects silently. Correction/void retains history. Gift concealment and guest users deferred.

## Visual identity and accessibility

Name Keari; clean, flat kea-inspired logo, blue accents, neutral surfaces and readable typography. Design can evolve; avoid cloning proprietary UIs or importing Kapo's styling as a requirement. Use semantic forms/table headings, keyboard navigation, focus, accessible labels, sufficient contrast, and textual status alongside colour. Do not place decorative UI elements that do not convey information. Empty/loading/error states must be useful, with actual actions. Minimal motion and responsive layout; validate on desktop and a phone-size viewport. An icon is not the entire design system.

### Copy and editing

- No subtitles, explanatory paragraphs, helper text, instructional hints, instructional placeholders, or empty-state instructions. Labels, values, controls, errors, and directly necessary status only. Do not introduce such copy unless explicitly asked.
- Single-line values are click-to-edit on their display surface, with Enter/click-away to save and Escape to cancel.
- A theme control (Auto/Light/Dark) is available from the profile overflow; Auto follows the operating system.
- Mobile gets fixed bottom navigation; desktop uses the top navigation.
- Project titles, product names and the account display name are click-to-edit. Enter or click-away saves; Escape cancels.
- Project and product images can be uploaded from their edit surfaces. Images are optional; a product can still use an external image URL.

## Research attention

The Research page has an Attention tab. Pending proposals are shown as cards with their kind, author, rationale, source and stale state. Reviewers can accept or dismiss; reviewers are the actors of any resulting change. Accepted/dismissed proposals move to History and link to the resulting product where applicable. Derived attention items show Must conflicts, unresolved Must assessment, stale assessments, stale proposals and conflicting specification claims.

## Admin role permissions

Settings → Roles lists each fixed project role with permission checkboxes. Saving a non-owner role updates its collection without changing existing grants. The Owner role is read-only.
