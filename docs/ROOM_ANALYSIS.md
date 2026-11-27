# Room analysis

## Reference research (high level only)

I inspected `manasra-carpet.com` in a browser and reviewed the static bundles loaded by its room flow. I did not call its analysis or telemetry endpoints, copy its code, copy its assets, or reuse its models.

The reference site has two separate experiences:

1. The product “View in 3D” control is a Babylon.js product viewer and is unrelated to room analysis.
2. “See it in your room” uses a lazy customer-photo bundle. The bundle loads an ONNX depth model only after a photo is selected, runs ONNX Runtime Web in a disposable Worker, prefers WebGPU and falls back to single-threaded WASM, and caches model bytes with the Cache API. Its high-level pipeline is: bounded image decode, EXIF focal-length read, monocular depth, floor-plane fitting from depth/normals, a floor mask refined from image colour, a furniture/foreground alpha layer, and floor lighting statistics. Preset rooms use pre-calibrated floor metadata instead of downloading the depth model.

The only remote-looking call found in the customer-photo bundle was a small “AR opened” beacon to `manasra-chat.web.app/api/ar`; it is telemetry, not the image-analysis path, and it was not called.

## License review

- Depth Anything V2 Small: Apache-2.0 according to the official Depth Anything V2 repository. The Base, Large and Giant variants are not suitable for this commercial store because the repository marks them CC-BY-NC-4.0. Source: <https://github.com/DepthAnything/Depth-Anything-V2>.
- ONNX Runtime: MIT. Source: <https://github.com/microsoft/onnxruntime/blob/main/LICENSE>.
- NVIDIA SegFormer: not selected. Its licensing/model-card terms were not needed for this feature and must not be introduced without a separate commercial-use review.

The repository did not contain a verified, self-hosted, quantized Depth Anything ONNX artifact, and `onnxruntime-web` was not installed. I therefore did not silently pull a third-party model from a CDN or commit an unverified weight file. The current deploy uses a dependency-free, quantized-resolution heuristic worker as a safe automatic baseline. It runs entirely on the device, uses at most 640px for analysis, and returns floor corners, a conservative foreground alpha mask, lighting metadata, confidence and a plausibility-sized floor. A low-confidence photo returns to the existing manual four-corner flow.

## Current pipeline

1. `lib/roomPhoto.js` decodes the phone image once and replaces it with a bounded JPEG (1600px, or 1280px on low-memory devices). The original file is released.
2. `lib/roomAnalysis.js` downsamples that local JPEG again to at most 640px, sends only the small RGBA buffer to a short-lived Web Worker, and never uploads the photo.
3. The Worker estimates a horizon from row transitions, creates a widening floor polygon, estimates floor colour/brightness/contrast, and identifies furniture-sized colour/edge regions above the floor as a soft foreground alpha mask. Flat, dark, bright or low-information images get confidence below 0.5.
4. The existing floor homography consumes the returned floor corners. The automatic foreground alpha is drawn above the rug, so furniture-like regions cover the rug without manual brush work. The existing movement, rotation, resize, save and mobile-safe room renderer remain unchanged.
5. Lighting values are applied to the existing floor shade/light layers. The analysis result is kept in component state only; no account data or photo is stored server-side.

## Presets and offline tooling

`node scripts/analyze-room.mjs` writes the reviewed bundled-room descriptors to `public/rooms/<room>/analysis.json` and matching `floor-mask.webp` files. The existing reviewed `foreground.webp` files remain the furniture layers for presets. Presets therefore load without model work.

## Tools and skills used or suitable

- Ponytail: smallest safe implementation and scope control.
- Cloud desktop CUA/in-app browser: reference-site inspection and live UI verification.
- Playwright: Chromium/WebKit, iPhone viewport emulation, upload/save smoke tests.
- Node `node:test`: geometry and worker-analysis checks.
- Browser Worker, Canvas/ImageData, Cache API and IndexedDB: local image processing and future model caching.
- `onnxruntime-web` / WebGPU / WASM: suitable for the approved Depth Anything V2 Small artifact once a verified sub-25MB quantized self-hosted build is provisioned.
- `onnxruntime-node` and Sharp: suitable for the offline preset-analysis script and mask QA.
- Browser screenshots and image metadata checks: visual QA, aspect-ratio and memory-bound checks.

## Known limitation and next upgrade

The baseline worker is not a learned monocular-depth model. It is deliberately small and safe on iOS, but unusual rooms, mirrors, stairs, very dark floors and heavy occlusion can still be sent to manual calibration. The next upgrade is to provision a verified Apache-2.0 Depth Anything V2 Small ONNX/W8 artifact in R2, add `onnxruntime-web` as a lazy client chunk, cache that artifact locally, and use its depth map for plane fitting while retaining this worker as the timeout/failure fallback.

## Occlusion hardening — 2026-11-27

The worker now returns a per-pixel `depthMap` proxy and soft `foregroundAlpha` instead of a single binary foreground decision. The proxy treats the fitted floor as the zero-height plane, applies a 1.5 cm minimum margin plus a 1% relative margin, uses smoothstep feathering, rejects isolated texture, preserves coherent thin structures, and filters low-chroma shadow-like patches. The custom-room renderer draws the immutable alpha once into a Canvas 2D layer clipped to the current carpet quadrilateral, so the room photo is only drawn over the carpet where an occluder is actually needed. Moving the carpet changes the clip/transform, not the analysis.

The hard-case set is `tests/room-hard/` and contains 20 locally generated synthetic composites: shoes, bags, toys, cables, chair/table legs, glass, sofa legs, pet, person, plant, stool, curtains, existing rug, reflections, sun/shadows, dark floor, clutter, stairs and floor edges. No royalty-free photo pack was supplied, so these are not photographic ground truth. Each case is labelled for front/middle/under-furniture positions in `manifest.json`; the generated smoke metrics are in `docs/room-hard-metrics.json`.

| Metric | Result | Interpretation |
| --- | ---: | --- |
| Hard cases | 20 × 3 labelled positions | Synthetic smoke set only |
| Analysis size | 640px maximum edge | Worker input remains bounded |
| Desktop analysis time | 13.08–72.73 ms, 21.40 ms average | Node/Sharp synthetic run, not a phone benchmark |
| Model download | 0 MB | Current fallback is dependency-free; no unverified model was shipped |
| Floor IoU / boundary F1 | Not measured | Requires hand-labelled real photographs |
| Thin-leg recall | Covered by unit fixture, not a corpus metric | A real-photo benchmark is still required |

MobileSAM/EdgeSAM/SlimSAM and learned depth are intentionally not included yet: there is no verified self-hosted commercial artifact in this repository and adding an unverified CDN model would violate the on-device/size constraints. The small “تعديل” control remains available for low-confidence or moved-under-furniture cases.
