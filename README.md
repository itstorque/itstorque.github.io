# itstorque.com

Personal site showcasing some of my work and interests hosted at hi.itstorque.com.

## Photo-roll frames

The carousel first shows a small preview, then replaces it with a decoded,
sharper image of the same photo. All six previews are preloaded after the first
photo and page are ready; only the current web image and its neighbours are
loaded ahead.
Neighbour downloads are skipped when the browser reports Save-Data. Switching
photos updates the image, caption, and frame together only after an image is
ready. Out-of-order loads cannot overwrite a newer selection, and a failed
upgrade retains its matching preview. Failed selections leave the previous
photo/caption/frame intact and show a retry message.

Committed JPEG variants live in `resources/portraits/previews/` (at most 320px
on the long edge and 12 KiB each) and `resources/portraits/web/` (at most 1400px
on the long edge and 250 KiB each). They keep the original aspect ratios and
use the same portrait crop. Originals are retained. Regenerate them on macOS,
using its built-in `sips` tool, with `node scripts/prepare_portraits.mjs`; pass
additional portrait filenames to generate variants for new photos. Generated
images are converted to sRGB and stripped of metadata, and the website/build
does not need any image-processing dependency.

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

See [the easter egg hints](./eastereggs.md) for a few nudges rather than a walkthrough.

### A walk along the top bar

The fixed accent bar on the homepage, blog archive, and blog posts starts at
**8px**. Hovering it with a mouse (or focusing it with the keyboard) pulls it
down to **12px**. Click, tap, or press Enter/Space to expand it to **48px**,
six times its resting height, and reveal a tiny yellow pixel duck with an orange
beak and webbed feet. Each opening gives it a new random position and facing
direction. It waddles back and forth along the bar, turning at its edges, at
about 55px/s; reduced-motion mode keeps the random spawn but skips the walk.
The page makes room for the expanded bar so navigation remains usable.
Click the empty bar again or press Escape to close it. Clicking the duck instead
shows a random line from [the editable hot-take bank](./resources/duck-hot-takes.js).
It pauses until the bubble disappears, then resumes even while hovered or focused.
The duck notices a mouse or hovering pen within **160px of its center**, turns
toward the cursor, and pauses its ordinary walk. This larger awareness area works
in both visitor and Author Mode without enlarging the duck's clickable button.
After a click, leave the awareness area and return to rearm that pause.
Touch does not trigger cursor attention.
The duck drops little treasures that fall straight down, even offscreen, and
stack where they land at the bottom of the page. The bar keeps up to 24
treasures, retiring the oldest unfocused one first. Closing it clears the pile.
After 30 seconds of inactivity the duck naps and stops dropping treasures
until you wake it. Treasures already falling still land. With reduced motion,
treasures appear directly in the pile.
The duck also celebrates finishing a blog. Type `quack` or the Konami code outside form fields
for a 20-duck parade. Typing the PIN the duck shares instead makes it gasp
and opens *Analyzing Pin Code Breaches* after 2.5 seconds. Press Escape to cancel.
A dropped paintbrush unlocks orange-and-yellow Duck Mode;
hover or keyboard-focus the falling brush to pause it, or click it in the pile.
Duck Mode never appears in the Themes dropdown, even after it has been unlocked.
Its palette follows page navigation, but refreshing returns to the last committed
normal theme (or dark pistachio if none was saved). The unlock remains available,
and the paintbrush can activate Duck Mode again on the refreshed page. Author Mode
is independent and remains enabled across refreshes.
The bar's open/closed state follows navigation in the same tab, including
Back/Forward, but resets on any refresh (normal or hard). Only that state is
saved in `sessionStorage`; each new page starts with a fresh duck spawn and no
carried-over speech, drops, or parade. Restoring it skips the opening and page
padding animations; clicking to open or close it still animates normally.

The egg-cooking post sets `duck_mood: horrified`: opening the duck there, or
arriving with it already open, gives it wide eyes, a gasping beak, and an alarmed
speech bubble. It stays frozen in horror instead of walking or napping; clicks
and the article-end reaction keep its dialogue egg-related. Other pages retain
the usual duck behavior, and closing/reopening the bar repeats its initial shock.

The character is an original inline pixel-art SVG with a two-pose walk cycle.
Animations pause while the bar is closed or the tab is hidden. Reduced-motion
preferences remove the transitions and walking, but still reveal the character.
Without JavaScript the bar stays a decorative 8px strip. Hidden/closed scenes
cancel their timers, and reduced motion turns the parade into a static lineup.

```sh
node --test tests/page-line.test.cjs
```

### Blog frog

On the blog archive page (`/blog`), hovering over the navigation's **Blog** button
changes its visible label to **Frog** and reveals a sideways pixel-art frog
peeking around the left edge near the bottom of the window, with its body
continuing offscreen. It retreats after hover/focus ends
and any active ribbit finishes.
Keyboard focus triggers the same effect. Clicking it (or pressing Enter/Space)
plays a short, synthesized two-part croak, moves its existing lip slightly, and shows
“Ribbit!” in a retro speech bubble above it instead of refreshing the page.
The bubble shares the duck's border, shadow, monospace font, and theme colors.
Touch taps also trigger the ribbit.
Sound starts only after activation; repeated clicks restart it without overlap.
An accessible status announces the ribbit or an audio error.
The labels reserve the same space to avoid shifting the navigation, and
reduced-motion preferences disable the slide and lip animations.
The homepage and individual blog posts retain the normal Blog link and do not
load the effect.

The hover effect uses CSS and an original pixel-art SVG on a crisp 4px grid.
A small script synthesizes the croak with Web Audio, with no external sound or
image dependency.
The hover effect works without JavaScript; clicking requires JavaScript.
Check the markup, styles, and audio behavior with:

```sh
node --test tests/quirks.test.cjs
```

### Silent separator strums

Across the site, crossing a horizontal section separator with a mouse or hovering
pen catches the string automatically, without clicking. It bends into a triangle
with its peak at the cursor and its ends fixed. While the cursor holds it below
**20 pixels** of displacement, it stays pulled without oscillating or requesting
animation frames. At 20 pixels it slips free and vibrates, then settles back to
the original border without changing layout or blocking clicks.

Fast pointer jumps release at the interpolated threshold intersection, not at
the overshooting cursor position. Leaving the line's ends or the window releases
the last held displacement. Returning through the resting line cancels the pull.
Scrolling, resizing, and page exit clean up the effect. Touch and dragging do
not pluck the lines, and reduced-motion preferences disable the effect entirely.

The default `pluck` model releases a triangular displacement at the actual
intersection point. Its Fourier coefficients are
`A_n = 2 h sin(n pi p) / (pi^2 n^2 p (1-p))`, where `p` is the fractional
release position and `h` is the signed displacement at release. A midpoint pluck
excites only odd modes; a pluck at one third suppresses multiples of three.
The endpoints cannot be displaced. A real pluck has infinitely many modes:
the rendering retains up to 64, with a smaller cutoff on narrow separators
to avoid undersampling. Each retained mode follows the damped string equation,
with a 4.2 Hz undamped fundamental and 1.8/s damping, and rings for up to 4.4 seconds.
Both the initial displacement and initial velocity use the same spatial Fourier
projection. Spatial sine values
are cached, and only released, ringing lines request animation frames. A ringing
line can be caught and pulled again rather than accumulating unbounded motion.

The release kick uses the cursor velocity **perpendicular** to the separator,
calculated from consecutive pointer samples and their timestamps, including
coalesced samples. Both slow and fast pulls release at 20 pixels, but faster pulls
give the vibration more initial velocity. For a small, bounded visual response,
`|v_release| = 300 tanh(v_cursor/1000)` pixels/second, signed in the pull direction.
Horizontal motion does not increase the kick, and speed does not change the
natural frequencies or the position-dependent mode selection. Equal or backwards
timestamps give zero initial velocity rather than an artificial kick; slipping
off an edge or leaving the window also releases with zero initial velocity.

The alternative single-harmonic model is also implemented for comparison:

- Default: `/blog` or `/?strum=pluck`.
- Alternative: `/blog?strum=harmonic` or `/?strum=harmonic`.

In `harmonic` mode, eight equal left-to-right bands select modes 1 through 8.
Mode `n` has `n` lobes and `n-1` interior nodes. This deliberately selects a
single eigenmode after the same triangular pull; unlike the default model,
its release shape is not the spectrum of a localized physical pluck.
Both models are silent and leave the existing frog interaction unchanged.

#### String playground

The [interactive playground](./experiments/string-lab/index.html) is source only.
Jekyll excludes the entire `experiments/` directory from local and production
builds, including the sitemap. Keep experiment-specific assets in that directory.
The old `/string-lab/` route is retired. This does not hide files in a public
Git repository.

Sliders control frequency, damping,
release distance, animation duration, maximum release kick, swipe sensitivity,
mode cutoff, and visual string width. A selector switches between the physical
pluck and single-harmonic comparison models. Defaults can be restored, and the
current settings can be bookmarked through the page's query parameters.
The controls affect only the preview string, not the rest of the site.
Its initial and reset values match the site-wide defaults; explicit bookmarked
settings still restore their saved values.

Frequency is independently specified: changing visual width does not simulate
a change in tension or mass density. Zero damping and critically/overdamped
combinations are supported. The duration control is a rendering cutoff, so a
short duration can stop a lightly damped wave before it physically decays.
Large waves expand their SVG viewport rather than being clipped.

Individual separator elements can also override the defaults with
`data-strum-frequency`, `data-strum-damping`, `data-strum-threshold`,
`data-strum-lifetime`, `data-strum-max-velocity`, `data-strum-sensitivity`,
`data-strum-max-modes`, and `data-strum-model`. Explicit `data-strum-string`
marks a custom element with a horizontal border as an interactive string.
After changing attributes, dispatch a bubbling `strum:configure` event from that
element to cancel its previous pull/vibration and apply the new settings.
Invalid settings disable that string and emit a `strum:error` message, shown in
the playground, rather than silently falling back. `strum:state` events provide
phase, contact position, displacement, speed, velocity, and released mode count.

```sh
node --test tests/separator-strum.test.cjs tests/quirks.test.cjs tests/string-lab.test.cjs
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
endpoint for `torque`, in the same tab (no popup or JavaScript redirect). JavaScript
adds a pending message and restores the button if navigation stalls or the reader
navigates away. The form can also work without JavaScript in a server-capable browser.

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
links and two newsletter options:

1. **Open prepopulated draft**: a Buttondown draft containing the full post content.
2. **Open blank compose**: write the newsletter yourself.

The draft subject is the post title for a single post; multiple new posts are
combined into one draft. Content is rendered from the current checkout using
Jekyll, without front matter, site navigation, the duck bar, or the signup form.
Image and link URLs are made absolute. Display equations use Buttondown's
supported math blocks, unchanged. Inline equations use Unicode mathematical
symbols and HTML subscripts/superscripts, without JavaScript or equation images.
The lightweight inline converter supports Greek letters, standard operators,
grouped scripts, common mathematical alphabets, fractions, and square roots.
It is not a full TeX engine: unsupported commands fail explicitly rather than
silently dropping notation. Code examples, escaped dollar signs, and display
equations are left alone. Review math, SVG images, and formatting in Buttondown
before sending.

**It does not send emails to subscribers.** Test emails and final sends remain
manual. Closing the issue records that the reminder was handled; rerunning the
same push does not create another issue, even if the original was closed.
Drafts have a stable per-reminder slug, so a retry can recover an existing draft
instead of creating a duplicate. A matching email that is no longer a draft is
never modified.

To receive the reminder by email, enable GitHub email notifications for issues
assigned to you in your [notification settings](https://github.com/settings/notifications).
GitHub creates the issue; your notification preferences control whether it emails
you. Enable Buttondown API access and add its key as the repository Actions secret
`BUTTONDOWN_API_KEY`. The key is only used by the workflow and is never included
in the website, reminder, or generated post content. A missing key or API failure
fails visibly rather than presenting a nonfunctional draft link. GitHub Actions
and Issues must be enabled, and repository policy must allow the workflow's
`issues: write` permission.

The workflow becomes active once these changes reach `main`. Check its run summary
after publishing. The reminder is triggered by the source push, not by successful
deployment, so verify the live post before sending.

To refresh an existing open reminder, use **Run workflow** on the newsletter
workflow and enter its issue number. This reuses the original push range and
reminder marker, renders the current post content, and updates the issue's
newsletter options without resetting checklist progress or removing notes.
An existing draft is reused without overwriting your manual edits. Closed issues
are not reopened. API POSTs are not automatically retried after an
ambiguous response; rerunning checks for existing reminders and drafts first.

Existing public posts are not backfilled on the first deployment of this workflow.
Creating `main` with no previous commit treats all public posts as new. Comparison
uses the push endpoints: a publication reverted before the end of that same push
does not count. Git-detected renames and moves preserving a public URL do not count
as new posts. Missing Git history or invalid metadata fails visibly in the run.
Historical plugins and build scripts are not executed during metadata detection.

Run reminder tests without creating issues or sending email:

```sh
bundle exec ruby tests/new_post_reminder_test.rb
bundle exec ruby tests/newsletter_content_test.rb
node --test tests/new_post_reminder.test.mjs tests/buttondown-draft.test.mjs tests/subscribe.test.cjs
```

## Author Mode

Visit `/author/` on each browser you want to opt in. The unlisted page has
`noindex` metadata, is excluded from the sitemap, and is not linked from navigation
or listed in `robots.txt`. Its toggle saves `authorMode: "true"` or `"false"` in
local storage and shows an explicit **Active / Off** status across reloads.
This is a convenience feature, **not authentication or access control**.

When active, the fixed duck bar stays open: the duck wears a large orange construction helmet,
and **Show unpublished posts**, **Refresh reminders**, and **Exit Author Mode**
appear alongside it.
The bar opens automatically on page load, navigation, and reload, regardless of
the ordinary duck bar's saved state. Its text and controls use the duck
bubble's high-contrast ink-and-paper palette rather than theme accent colors,
so they remain readable in every theme. On small screens, the bar grows to fit
the controls without covering navigation.
Treasure drops are disabled in Author Mode. Enabling it clears any falling
treasures and cancels pending drops; the ordinary duck still drops treasures
when opened outside Author Mode.
Exit removes the browser's
`authorMode` flag, immediately hides author controls and unpublished previews,
and cancels any pending lookup. Changes also synchronize across tabs.
Ordinary visitors see no author UI and make **zero GitHub API requests**.
Storage errors are reported on the settings page (and in the console); failed
storage writes cannot enable the mode.

The browser fetches open issues from the public `itstorque/itstorque.github.io`
GitHub REST API, without credentials or a PAT. The existing workflow has no
reminder label: reminders are matched by **both** the title prefix
`Review and send blog newsletter:` and the repository-specific
`<!-- new-post-reminder:itstorque/itstorque.github.io:RUN_ID -->` body marker.
Pull requests and unrelated issues are excluded; paginated results are supported.
These are **manual newsletter-send reminders for newly public posts**, not
scheduled draft-publication reminders. Keep the frontend filter in sync if the
workflow changes.
Open reminder links have a red background with high-contrast white text to draw
attention. Empty lists and unavailable reminders keep the normal bar styling.

Results (including empty lists) are cached in session storage for **20 minutes**.
Network errors, timeouts, invalid responses, and HTTP 403/429 do not disrupt the
site; the bar offers a GitHub issues link and failed lookups are also cached for
20 minutes to avoid retrying on every reload. No automatic polling occurs.
Use **Refresh reminders** to clear the reminder cache and fetch the current open
issues immediately, without reloading the page or changing Author Mode. Manual
refreshes also bypass the browser's HTTP cache. The button is disabled while a
lookup is running to avoid overlapping requests; failures leave Author Mode
usable and allow another manual attempt.

The duck bar's **Show unpublished posts** checkbox saves `showUnpublished`, which
defaults to off. Only when both flags are true does the blog archive show posts
whose `post_published` metadata is false, with an **Unpublished** badge. This
replaces the old `?dev` archive shortcut. The site already builds these posts
publicly: hiding them from the index is not privacy. Posts excluded by Jekyll
(such as `published: false`) are not added back to the build.

```sh
node --test tests/author-mode.test.cjs tests/page-line.test.cjs
```

### Site build

```sh
bundle exec jekyll build
EXPERIMENTS_BUILD_CHECK=1 node --test tests/string-lab.test.cjs
```

The workflow scripts and tests are excluded from the generated website.
