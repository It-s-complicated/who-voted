# Juno

Juno offers a path through the site's real elections. The first suggestion is
another year in the same state when one exists. Elections on the same day
follow, then elections with the same minimum voting age. Each election
appears once. The next suggestion is a button press away and no browsing
history is stored.

## Character and interaction

Juno is an athletic black-and-white spaniel with a flying red scarf, a tall
feathered tail and a travel satchel. A small sniff and a paw lift lead into a
running bound with extended legs. Juno catches the chart above the satchel
and dips to file it. The catch takes 2.08 seconds.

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
Repeat with reduced motion and blocked storage. On Berlin 2026 follow the
link to Berlin 2023 or use **Andere Spur** to find Mecklenburg-Vorpommern on
the same day. Cycle the links without changing the saved count.

[Desktop](pr-assets/juno-desktop.png) · [Mobile](pr-assets/juno-mobile.png) ·
[Another trail](pr-assets/juno-feature.png) · [GIF](pr-assets/juno.gif) ·
[MP4](pr-assets/juno.mp4)
