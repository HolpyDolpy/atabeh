# Atabeh / Manasra room-preview QA

Final result: passed

## Reference

- Source product flow: https://manasra-carpet.com/product/amber-5/
- Source chooser and live room scene were captured in the Codex browser during this task.

## Implementation checked

- Staging target: `https://staging.atabeh.ps/product/product-mv89kmb4#room-preview`
- Cloudflare staging version: `7d1c1090-a12a-42a7-95d6-6001ea586fe9`
- Git commit: `1ed755b`

## Visual checks

- The chooser matches the reference's two-column desktop composition: upload/guide/QR on one side and scrollable room cards on the other; mobile collapses to one column.
- The room scene matches the reference's white toolbar, framed photo canvas, large ellipse rotation control, right-side zoom stack, drag/rotate/zoom/pan instructions, and white product-size rail.
- The selected Atabeh variant image and real dimensions remain projected through the calibrated room floor; no fixed demo rug or Manasra product asset is used.
- Atabeh's custom-size quote and floor-bound clamp remain as deliberate functional improvements.
- Live browser comparison passed: the chooser, locally generated QR, preset selection, white scene toolbar, rotation ring, zoom controls, rug projection, and bottom size rail all rendered without broken assets.

## Functional checks

- `npm run build` passed.
- `node --test tests/*.test.mjs` passed: 79 tests, 0 failures.
- Static coverage verifies the chooser, guide, QR handoff, toolbar, large ring, zoom controls, real image selection, homography, room calibration, and rotated floor-bound clamping.
- Production `atabeh.ps` was not changed; this work targets staging only.

## Known limitation

The repository has three calibrated room photos while Manasra currently offers more. Copying extra rooms without properly calibrated floor and occlusion data would reduce realism, so only the real Atabeh presets are shown.
