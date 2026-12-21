# Kalle

A reader checking another result can return to the last different election
they saved directly from the shelf. The save button turns into **Entfernen**
so they can undo a save in place.

## Character and interaction

Kalle is a round, black-and-white spaniel pup with a brass tag, a freckled
muzzle and a wicker basket. He offers a paw, crouches, springs up with his
front paws tucked, catches the chart, then bows to drop it into the basket.
The entire catch takes 1.88 seconds.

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
Repeat with reduced motion and blocked storage. Check that the shortcut never
points back to the current election and that **Entfernen** leaves the other
elections in place.

[Desktop](pr-assets/kalle-desktop.png) · [Mobile](pr-assets/kalle-mobile.png) ·
[Collection](pr-assets/kalle-feature.png) · [GIF](pr-assets/kalle.gif) ·
[MP4](pr-assets/kalle.mp4)
