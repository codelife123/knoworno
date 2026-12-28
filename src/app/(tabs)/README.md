# Tabs

Phase 1 keeps the Expo template's existing tab routes at `src/app/index.tsx`
(Home) and `src/app/explore.tsx` (Explore), wired through
`src/components/app-tabs.tsx`, to avoid route conflicts with a `(tabs)` group
for the same paths. Phase 2 can move screens into this group when the real
Home / Play / Leaderboard / Shop tabs are built.
