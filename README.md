# itstorque.com

Personal site showcasing some of my work and interests hosted at hi.itstorque.com.

## Photo-roll frames

The homepage portrait starts without a frame. Clicking the photo or **Next photo**
cycles through the roll. Frames activate for all photos after five net steps from
the starting photo, in either direction. Going straight forward activates them at
"oops, end of this roll!"; going backward also requires five clicks, rather than
activating on the first wrap. Before activation, opposite-direction steps cancel
progress. Each page visit randomly assigns six distinct frames to the six photos
from a pool of eight styles: curls, scrolls, loops, arches, leaves, double-oval,
soft-wave, and looped-wave. The last three are original hand-drawn-style designs.
Each photo keeps its assigned frame for the whole page visit. Once activated, frames
remain visible through every forward and backward cycle. Reloading starts frameless
again with a new random assignment; activation is not saved between visits.

The frame pool is shuffled once with Fisher-Yates, then indexed by photo, rather
than re-randomized on each click or roll. The SVGs are used as alpha masks painted with
the current theme's accent color, so changing themes recolors the frame immediately.
The supplied SVG stroke weights are doubled while retaining the finer detail lines;
the new styles use similarly bold strokes.
Frames stay inside the existing portrait box; the image's edges are clipped,
not scaled down, so the photo keeps its original scale and position. Captions
and controls do not shift when the frame changes. Frames remain decorative and
click-through. The double-oval style uses an elliptical crop matching its inner
border; rectangular frames retain the proportional inset crop. Both crops resize
with the photo, including at the mobile aspect-ratio breakpoint.

```sh
node --test tests/portrait-frames.test.cjs
```

## Quirks

On the `quirks` branch's blog archive page (`/blog`), hovering over the navigation's **Blog** button
changes its visible label to **Frog** and reveals a small frog peeking in from
the left edge near the bottom of the window. It retreats after hover/focus ends
and any active ribbit finishes.
Keyboard focus triggers the same effect. Clicking it (or pressing Enter/Space)
plays a short, synthesized two-part croak, inflates the frog's throat, and shows
“Ribbit!” instead of refreshing the page. Touch taps also trigger the ribbit.
Sound starts only after activation; repeated clicks restart it without overlap.
An accessible status announces the ribbit or an audio error.
The labels reserve the same space to avoid shifting the navigation, and
reduced-motion preferences disable the slide and throat animations.
The homepage and individual blog posts retain the normal Blog link and do not
load the effect.

The hover effect uses CSS and a decorative inline SVG. A small script synthesizes
the croak with Web Audio, with no external sound or image dependency.
The hover effect works without JavaScript; clicking requires JavaScript.
Check the markup, styles, and audio behavior with:

```sh
node --test tests/quirks.test.cjs
```

## Silent separator strums

Across the site, a mouse or hovering pen catches horizontal section separators
without clicking. The string bends into a triangle with fixed endpoints and its
peak beneath the cursor. It remains held without oscillating below **28 pixels**
of displacement, then slips free and vibrates at the release threshold.
The defaults are a **4.2 Hz** undamped fundamental, **1.8/s** damping, a maximum
release kick of **300 px/s**, and a **4.4-second** animation lifetime.

Fast pointer jumps release at the interpolated threshold intersection rather
than the overshooting cursor position. Leaving the line or window releases the
last held shape; returning through rest cancels the pull. Scroll, resize, and
page exit clean up the effect. Touch and dragging do not pluck the strings, and
reduced-motion preferences disable it. The effect is silent, decorative, and
does not change layout or intercept clicks.

The default `pluck` model projects the triangular displacement and initial
velocity onto fixed-end standing waves. Its coefficients are
`A_n = 2 h sin(n pi p) / (pi^2 n^2 p (1-p))`, where `p` is the fractional release
position and `h` is the signed displacement. Midpoint plucks suppress even modes;
one-third plucks suppress multiples of three. A real pluck has infinitely many
modes; rendering retains up to 64, with a smaller spatial cutoff on narrow lines.
Released strings can be caught again without accumulating unbounded motion.

The kick uses timestamped cursor velocity perpendicular to the string, including
coalesced pointer samples:
`|v_release| = 300 tanh(v_cursor/1000)` pixels/second, signed in the pull direction.
Speed changes the release velocity, not the natural frequencies or mode selection.
Unresolvable timestamps and releases off an edge/window produce zero initial
velocity. Frequency is specified independently of visual width; tension and mass
density are not simulated.

The optional `?strum=harmonic` comparison divides the line into eight equal bands
and selects one standing wave instead of a physical pluck spectrum. Mode `n` has
`n` lobes and `n-1` interior nodes. `?strum=pluck` selects the default model.

Individual strings can override defaults with `data-strum-frequency`,
`data-strum-damping`, `data-strum-threshold`, `data-strum-lifetime`,
`data-strum-max-velocity`, `data-strum-sensitivity`, `data-strum-max-modes`, and
`data-strum-model`. `data-strum-string` marks a custom horizontally bordered
element. After changing attributes, dispatch a bubbling `strum:configure` event
from that element to cancel its previous pull/vibration and apply the settings.
Invalid settings disable that string, log an error, and emit `strum:error`.
`strum:state` reports phase, position, displacement, speed, velocity, and mode count.
Undamped, critical, and overdamped motion are supported; large waves expand the
SVG viewport instead of clipping. Lifetime is a rendering cutoff, not damping.

```sh
node --test tests/separator-strum.test.cjs
```

## Theme-aware text selection

Text selection on all layouts uses the active theme's `--c-font-sel-bg` highlight
and `--c-font-sel` text color. The rules live in the shared color stylesheet,
so selections update when the theme changes, including on the homepage, blog
archive, and individual posts. Firefox uses the same colors.

```sh
node --test tests/theme.test.cjs
```

## Newsletter signup

The shared [subscribe card](_includes/subscribe.html) appears on the blog archive
and individual posts. It submits a normal HTML POST to Buttondown's public signup
endpoint for `torque`, in the same tab (no popup or API key). JavaScript adds a
pending message and restores the button if navigation stalls or the reader comes
back. The form still works without JavaScript.

**Submitting is not the same as subscribing.** Buttondown shows the actual result
and any CAPTCHA or validation steps. A reader may then need to click a confirmation
link in their inbox before becoming an active subscriber. We deliberately do not
show a local "You're subscribed!" message when we cannot verify that.
See Buttondown's [embed guidance](https://docs.buttondown.com/building-your-subscriber-base)
and [double opt-in explanation](https://docs.buttondown.com/double-opt-in).

### Test the button

Automated feedback and markup tests, without creating subscribers:

```sh
node --test tests/subscribe.test.cjs
```

For a real end-to-end delivery check, use an email address **you control**:

1. Open `/blog` (or a blog post). Empty/invalid addresses should be blocked.
2. Submit your own address. You should continue to Buttondown; complete any
   verification there and read its result. A pending message alone is not success.
3. Check your inbox and spam folder for the confirmation email, and click its link.
4. In [Buttondown's subscriber dashboard](https://buttondown.com/subscribers),
   check that the address is active/confirmed, not just pending/unactivated.
   An existing subscriber may not receive a new confirmation email.
5. Send yourself a test newsletter from Buttondown to check delivery, then remove
   the test subscriber if desired.

Local browser checks use a localhost-only mock receiver to verify the exact
native POST, result navigation, error navigation, and browser-back recovery.
Those checks do not prove live email delivery. Never test with someone else's
address, and never put a Buttondown API key in the website.

## New-post email reminders

The [new-post reminder workflow](.github/workflows/new-post-reminder.yml) runs on
every push to `main`, including PR merges.
It compares the published posts before and after the whole push, so promoting a
draft also counts as a new post. A draft or an edit to an already-public post is
not a new-post announcement.

Use `post_published: true` in a post's front matter to make it public, and remove
`published: false` if present. Detection follows Jekyll's metadata, defaults,
collection output settings, and exclusions.

When there are new posts, it opens a GitHub issue assigned to `itstorque` with post
links and a checklist for composing, testing, and sending a newsletter in
Buttondown. **It does not send emails to subscribers.** Closing the issue records
that the reminder was handled; rerunning the same push should not create another
issue, even if the original was closed.

To receive the reminder by email, enable GitHub email notifications for issues
assigned to you in your [notification settings](https://github.com/settings/notifications).
GitHub creates the issue; your notification preferences control whether it emails
you. No Buttondown secret is required. GitHub Actions and Issues must be enabled,
and repository policy must allow the workflow's `issues: write` permission.

The workflow becomes active once these changes reach `main`. Check its run summary
after publishing. The reminder is triggered by the source push, not by successful
deployment, so verify the live post before sending. A future extension could create
a Buttondown draft automatically while keeping the final send manual.

Existing public posts are not backfilled on the first deployment of this workflow.
Creating `main` with no previous commit treats all public posts as new. Comparison
uses the push endpoints: a publication reverted before the end of that same push
does not count. Git-detected renames and moves preserving a public URL do not count
as new posts. Missing Git history or invalid metadata fails visibly in the run.
Historical plugins and build scripts are not executed during metadata detection.

Run reminder tests without creating issues or sending email:

```sh
bundle exec ruby tests/new_post_reminder_test.rb
node --test tests/new_post_reminder.test.mjs tests/subscribe.test.cjs
```

### Site build

```sh
bundle exec jekyll build
```

The workflow scripts and tests are excluded from the generated website.
