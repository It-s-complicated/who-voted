# Pico

The two bars start at zero and end at 100% of their own labeled groups. They
use the eligible and resident colors of the Sankey. The collection gives the
numerator, both totals, the voting age, the result status and the population
reference date for each election. Percentages use voters throughout, even in
states with multiple votes per person.

## Character and interaction

Pico is a graphic, square-pawed spaniel with an eye patch, a bow tie and an
abacus on a card file. A small preparatory hop leads into the catch. His ears
swing out, his paws tuck in and the counters slide when the chart goes into
the file. The catch takes 1.72 seconds.

The dog and the **Sammlung** label form one button. Hovering or focusing it
triggers one brief greeting. Glances respond to the chart, the year selector and
the shelf controls. No animation loops beside the results.

Saving an election records the selection immediately. A miniature of this
election's Sankey arcs through the space beside the dog. A short toss from the
receptacle keeps the card clear of controls and text in tight layouts. The
card follows the muzzle through landing and shrinks into the collection. Three
paper slips show the first three saves. The count gives the exact total.
**Fang wiederholen** replays the motion without adding another election.

With reduced motion the dog stays still, the slips and count change immediately,
and the replay control is hidden. Leaving the page, opening the dialog, scrolling
the dog out of view or hiding the tab cancels an active catch. The chart and
table also work with JavaScript disabled.

## Data

Only allowlisted collection IDs are saved in `who-voted:collection:v1`. The current
Astro collection supplies titles and destinations. Writes re-read the stored
list and use Web Locks when available. If storage is blocked, the dialog explains
that the in-memory list lasts only through the current client-side navigation.
There is no account, analytics event or additional data service.

## Verify

Run `pnpm test`, then `pnpm preview`. Open `/berlin/2023/` on a desktop and
a narrow mobile viewport. Use the keyboard to collect and replay a catch, switch
years, collect a second election, reload, follow a saved link and remove both.
Repeat with reduced motion and blocked storage. Collect Berlin 2023 and
Hamburg 2025. Verify the comparison keeps people counts and different
population dates visible alongside both percentages.

[Desktop](pr-assets/pico-desktop.png) · [Mobile](pr-assets/pico-mobile.png) ·
[Turnout comparison](pr-assets/pico-feature.png) · [GIF](pr-assets/pico.gif) ·
[MP4](pr-assets/pico.mp4)
