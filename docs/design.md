# Roamcraft design notes

## Product idea

Roamcraft combines “roam” (discovery) with “craft” (a considered plan). Its main promise is a useful first draft with room to change your mind. It is a planning tool, not a booking marketplace.

## Research translated into decisions

- [Meridian / Novilance](https://www.novilance.com/portfolio/meridian-travel): destination photography, editorial hierarchy, and a visible itinerary. Roamcraft uses a single Kyoto feature story to introduce the Kyoto trip builder rather than a decorative hero with no destination workflow.
- [Veya Stays](https://www.framer.com/marketplace/templates/veya-stays/): calm, premium travel presentation and a clear path into planning. Roamcraft keeps its primary action beside the page heading and carries the same visual language into the actual builder and editor.
- Domain needs: budgets belong beside the itinerary; a day needs a neighborhood and transport context; solo/couple/group differences belong in the input, not in separate marketing pages.

## Visual system

| Token | Value | Role |
| --- | --- | --- |
| Paper | `#f8f8f4` | Main canvas |
| Pale sage | `#f0f2eb` | Navigation |
| Forest | `#234a3d` | Actions and identity |
| Ink | `#293b32` | Primary text |
| Hairline | `#e1e5dd` | Quiet boundaries |
| Serif | Libre Caslon Display | Destination and section headings |
| Sans | DM Sans | Inputs, navigation and itinerary details |

No gradient text, fabricated customer counts, neon effects or promotional metric cards. The budget total is derived from the actual itinerary. Small radii, restrained icons and a consistent spacing system keep attention on the trip.

## Interaction decisions

- A native modal trip builder keeps the dashboard context and traps keyboard focus.
- The builder requests real AI generation after sign-in. Failures never return canned itineraries.
- Day tabs reduce the amount of itinerary content shown at once.
- Maps links point to searches for the actual activity location instead of showing a decorative map.
- Activity editing recalculates group costs immediately; persistence is explicit through Save journey.
- Group edits use revision checks and explicit refresh. Snapshot sharing is clearly described as an independent copy.
- Mobile navigation collapses, content becomes a single column, and the day tabs scroll inside their own region.
- Reduced motion preferences are respected. Focus rings, semantic controls, labeled inputs, loading/error states and 44px mobile targets are included.

## Verification

Desktop (1440px) and mobile (390px) screenshots, Chrome workflow tests, image loading checks and browser console checks are part of the local review. The app’s visual review is a heuristic assessment, not a claim of a completed professional accessibility audit or user study.
