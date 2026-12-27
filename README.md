# itstorque.com

Personal site showcasing some of my work and interests hosted at hi.itstorque.com.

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
### Silent separator strums

Across the site, crossing a horizontal section separator with a mouse or hovering
pen gives it a small, silent strum. Its ends stay fixed, and it settles back to
the original border without changing layout or blocking clicks. Scrolling,
resizing, and touch input do not strum the lines. Reduced-motion preferences
disable this effect entirely.

The default `pluck` model releases a triangular displacement at the actual
intersection point. Its Fourier coefficients are
`A_n = 2 h sin(n pi p) / (pi^2 n^2 p (1-p))`, where `p` is the fractional
crossing position and `h` is the signed, speed-dependent displacement. A midpoint pluck
excites only odd modes; a pluck at one third suppresses multiples of three.
The endpoints cannot be displaced. A real pluck has infinitely many modes:
the rendering retains up to 64, with a smaller cutoff on narrow separators
to avoid undersampling. Each retained mode follows the damped string equation
with zero initial velocity, a 2.2 Hz undamped fundamental, and 4.2/s damping.
Spatial sine values are cached, and only active lines request animation frames.
Each new crossing replucks the line rather than accumulating unbounded motion.

Crossing strength uses the cursor velocity **perpendicular** to the separator,
calculated from consecutive pointer samples and their timestamps, including
coalesced samples. Slow passes are gentle; faster swipes make a larger strum.
The amplitude varies smoothly from 0.75 to 12 pixels:
`|h| = 0.75 + 11.25 (1 - exp(-v/900))`, with `v` in pixels/second.
About 100 px/s gives 1.93 pixels; 2,000 px/s gives 10.78 pixels.
Horizontal motion does not increase the strength, and speed does not change
the string's natural frequencies or the position-dependent mode selection.
Samples with equal or backwards timestamps use the minimum strength instead
of producing an unbounded velocity. This applies to both rendering models.

The alternative single-harmonic model is also implemented for comparison:

- Default: `/blog` or `/?strum=pluck`.
- Alternative: `/blog?strum=harmonic` or `/?strum=harmonic`.

In `harmonic` mode, eight equal left-to-right bands select modes 1 through 8.
Mode `n` has `n` lobes and `n-1` interior nodes. This deliberately selects a
single eigenmode; it is not the spectrum of a localized physical pluck.
Both models are silent and leave the existing frog interaction unchanged.

```sh
node --test tests/separator-strum.test.cjs tests/quirks.test.cjs
```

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
