# Kid Habit Trainer — design record

Telegram Mini App for a child of about 10. The child opens it from a reminder, marks a task done and spends the reward on a build. Phone only.

## Identity
- Two original worlds, switchable: **Cave** (`blocks`) — stone, torchlight, square pixel edges; **Park** (`toy`) — bright plastic, thick navy outline, round corners.
- Type: Cave — Press Start 2P for short titles, Handjet for everything the child reads; Park — Rubik 700/800.
- Colour jobs: accent (amber / yellow) is only for the action the child can take and for things already earned; green is progress; red is the block counter; grey is locked.
- Signature: the build site — blocks the child earned and placed.

## Rules
- Text contrast at least 4.5:1 in both skins, including locked items (no opacity on text).
- Text the child must read is 13px or larger; the pixel face is for short titles only.
- Buttons at least 44px high. The build site is an 8×8×6 isometric field drawn on canvas; a ground tile is about 40px wide.
- Icons are one stroke set in `currentColor`; no emoji in the app. Bot messages in the chat may use emoji.
- One section per tab: Tasks (XP, today, chest), Build, Trophies.
- Motion stops under `prefers-reduced-motion`. Zoom is not blocked.

## Refusals
- No third-party game names, characters or textures.
- No penalties screen: a miss can break a streak, but earned stars and blocks are never taken away.
- No decorative gradients; a gradient must be a material (see design.json).

## Parent screen

- Separate look (`webapp/admin.css`): system font, light or dark from Telegram, one green accent. No game frames, no pixel type.
- Destructive actions confirm in place, next to the button, and say what will be lost.

## Exercise card

- Our own drawings on canvas (`webapp/exercises.js`), no third-party GIFs. Bones keep their length, so poses stay believable.
- Three short technique lines and one safety line. Tap on the drawing pauses it; under reduced motion it starts paused.
- Video is only a YouTube link chosen by the parent.

## Motion and haptics

- Feedback confirms an action: small on a set, medium on a task, full-screen only on a new level.
- Every vibration goes with something visible; tab and choice changes use the selection tick only.
- One-shot motion stays around half a second and never blocks the next tap; everything stops under reduced motion.
