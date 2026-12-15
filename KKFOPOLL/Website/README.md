# KKFOPOLL

A rating website for the school's KKFO. Students pick their grade, then tap a red, yellow or green smiley, or write their own reason. Admins sign in to see the results, broken down per grade.

Made by Oliver Enzo Brumaru.

This folder is a complete, working website. If you are an AI changing it, keep the rules in "Requirements" below and keep the file layout.

## Files

| File | What it does |
| --- | --- |
| `index.html` | All screens: fullscreen gate, loading screen, grade wheel, smileys, own-reason screen, thank-you screen, admin sign-in and admin results. |
| `style.css` | All styling and animations. |
| `config.js` | Supabase project URL and publishable key, grade list, timings, watermark text. |
| `i18n.js` | Every text on the site in English (`en`), Danish (`da`) and German (`de`). |
| `wheel.js` | The iOS alarm-clock style spinning picker used for the grade. |
| `app.js` | Screen flow, fullscreen rules, voting, admin sign-in and the results dashboard. |
| `flag-da.png`, `flag-en.png`, `flag-de.png` | Round flag buttons for Danish, English and German. |
| `manifest.webmanifest`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `favicon-32.png` | Let the site be added to an iPad or phone Home Screen as its own app. Opened from the Home Screen icon, it counts as fullscreen and starts straight away. |
| `supabase/kkfo.sql` | Database setup: tables, the admin account and the server functions. Run once. Never upload it to a public place, it holds the admin password. |

All website files sit next to each other in one folder on purpose, so they can be uploaded to GitHub through the browser.

## Setup

1. Open the Supabase project `kuixpjhzrmsinzvdkyvs` (the StrikeCorporations project), go to **SQL Editor**, paste all of `supabase/kkfo.sql` and run it.
2. Host the folder on any static host (GitHub Pages, Netlify, Vercel or a school server). It has no build step. Don't upload `supabase/kkfo.sql`: it holds the admin password in plain text.
3. Open the site, press the fullscreen button and vote.
4. On an iPad: open the site in Safari, tap Share, then Add to Home Screen.

To try it without the database, open `index.html?mock`. It fills in fake votes, and the demo admin password is `demo1234`.

## Requirements

1. **Fullscreen only.** The site is blocked until it's in fullscreen. A round fullscreen button sits in the middle of the screen. If the user leaves fullscreen, the block comes back and their progress is kept. On devices with no fullscreen support at all (iPhone Safari), the button starts the poll anyway.
2. **Loading screen.** Right after going fullscreen the first time, `KKFOPOLL` animates in letter by letter. The O in POLL turns into a smiley, POLL turns red, yellow and green, and a gradient line sweeps under it. Then it fades into the grade screen. Only `transform`, `opacity` and a short `filter` blur are animated, so it stays smooth.
3. **Grade first.** "What grade are you in?" uses a spinning wheel like the iOS alarm clock. It drags with mouse or touch, scrolls with the wheel, works with the arrow keys and snaps to a row. Only real grades from 0 to 10 can be picked, with no typing. The server also rejects any other grade, so made-up grades like 13561 can't be sent.
4. **Vote.** There are three big smileys, Red (not good), Yellow (okay) and Green (really good). An **Other** button at the bottom opens a text box for the student's own reason, up to 300 characters. After voting, a thank-you screen shows, and after 4 seconds it goes back to the grade wheel for the next student (kiosk mode).
5. **Languages.** Danish, English and German, shown as round flag buttons at the top left. Danish is the default, and the last choice is remembered on that device.
6. **Watermark.** "Made by Oliver Enzo Brumaru" sits in the bottom left corner on every screen.
7. **Admin sign-in.** The **Sign in** button is at the top right. The username is `Admin`. The password can only be letters and numbers: the field removes symbols as you type, and the server refuses any password with symbols. The password is never in the website code. It is checked on the server against a bcrypt hash in `kkfo_admins`.
8. **Admin results.**
   - Totals for Red, Yellow, Green and Other, with the share of all votes. The biggest one is marked "Most".
   - A **By grade** list for the chosen smiley, for example "75% of 6th grade had a really good time". It is sorted with the highest grade first, and each grade shows a bar with all four answers.
   - Every written reason, with grade and time.
   - It updates by itself every 15 seconds, and has Refresh, Sign out and Delete all votes (asks first) buttons.

## Security

- Students can't read the votes table. Row level security is on with no policies, and table rights are taken away from `anon` and `authenticated`.
- The site talks to the database only through three functions:
  - `kkfo_vote(p_grade, p_mood, p_reason, p_lang)` checks the grade (0 to 10), the mood and the reason length before it saves.
  - `kkfo_admin_stats(p_user, p_pass)` returns the results only after the password check.
  - `kkfo_admin_clear(p_user, p_pass)` deletes all votes only after the password check.
- After 30 wrong passwords in 15 minutes, sign-in is locked for everyone for 15 minutes.
- Only the publishable key is used in the browser. Never put a `service_role` or secret key in this site.
- To change the admin password, run this in the SQL Editor:
  `update public.kkfo_admins set pass_hash = extensions.crypt('NewPassword123', extensions.gen_salt('bf', 10)) where username = 'Admin';`

## Design

- Plain white theme: white background, dark navy `#14163a` text and buttons, light grey `#f5f6fb` cards.
- Fonts: Fredoka for headings and Nunito for text, from Google Fonts.
- Colours: red `#ff5468`, yellow `#ffc83a` (darker `#d99a00` when it is text on white), green `#2fd682`, own reason `#8f8cff`.
- Big round buttons that are easy to tap on a tablet.
- With "reduce motion" switched on in the system settings, the animations are skipped.
