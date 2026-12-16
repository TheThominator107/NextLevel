# Home drill animations

The 96 home-drill videos in `drills/v/` (English) and `drills/v/es/` (Spanish) are drawn by these scripts.

- `engine.js`: the camera, the player (built in 3D and drawn as flat shapes), the ball, cones, the rebound net, captions and markers.
- `scene.js`: one scripting format for every drill (ball path, foot and hand contacts, movement, props).
- `d_*.js`: the drills, by group (ball mastery, juggling, wall, dribbling, finishing, movement, keeper).
- `titles.js`: Spanish drill titles. `page2.html` loads everything for rendering.

Render (needs Chrome, Playwright and ffmpeg; copy the fonts bigshoulders-700.woff, inter-600.woff and inter-700.woff next to page2.html):
`python3 render2.py 0 2 & python3 render2.py 1 2` writes `out2/en|es/<id>.mp4` (60 fps) and a poster `<id>.jpg`; add drill ids to re-render only those.
A clip whose last frame differs from its first blends its final moment into the start, so it loops without a jump.
Rolling balls and running players are steered round cones, and every dribble ends with the ball stopped under the sole.
Drills with cones are laid out wider (`SPREAD` set at the top of d_dribble.js and d_move.js) and play a little slower (`pace`).
Clips play 25% faster than they are scripted (`SPEED` in engine.js).
