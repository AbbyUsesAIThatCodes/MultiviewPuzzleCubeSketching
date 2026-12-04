# Multiview Puzzle Cube Sketching

A four-step Design and Modeling worksheet for the 3 × 3 × 3 puzzle-cube project. Students sketch from the example they can turn on screen or a matching physical model. The app doesn't fill in answers and checks completeness, not correctness.

1. **Whole Cube:** Start, Quarter Turn, Half Turn, and Three-Quarter Turn are top-up isometric views of one cube. Click or focus a face cell and press Enter/Space to apply the selected piece letter and color.
2. **Layers:** Record Top, Middle, and Bottom independently. In all three, the front edge is at the bottom.
3. **Pieces:** Select a piece and sketch Top, Front, Right Side, and Isometric separately. Click the base or an exposed face to build the isometric shape; coordinate controls can reach hidden cells. Drag the isometric sketch or use its arrow buttons to rotate the view without changing the drawing or its dimensions. Reset View returns to the starting angle. The flat-view edge labels, loose reference-piece face labels, and the isometric FRONT edge use the same orientation. Lock Dimensions checks the matching projected edges: Top/Front width, Top/Right Side depth, and Front/Right Side height. The isometric sketch must have the same width, depth, and height. Changing a locked dimension requires another check. The app checks dimensions, not exact shape or agreement with the reference.
4. **Review & Download:** Click **Download Submission** to save one PDF automatically named for the selected cube with all four whole-cube views, all three layer grids, and all four views and locked dimensions for each loose piece. Upload the PDF through Google Classroom. No accounts, analytics, or app-side uploads.

The Reference Cube stays available throughout. Drag or use the arrows to rotate. Use the fixed-angle buttons to match a sketch. Break Apart animates a visual separation. Drag each piece directly in the same large viewer, or select its letter and rotate it with the arrow controls. Put Together reverses the presentation. The animation does **not** simulate collision-free physical disassembly.

**Continuing another day:** Click **Save Progress** before leaving, even when browser autosave is available. Keep the .json file in an approved place you can reach next time. Click **Load Progress** and select that file to restore its reference cube, sketches, dimension locks, step, and selected piece. The app asks before replacing a nonempty draft for that cube; other cube drafts stay unchanged. The progress file contains no account or student name. Submit only the finished PDF. Browser autosave also remembers which cube was last open, but it is a convenience and may be unavailable or cleared by school device policies. Progress files are versioned separately from the existing browser autosave format. The PDF metadata contains a random ID per export with no student identity. It can help identify a reused export, not prove authorship. Prefer checking a student's explanation of one piece in two views.

## Review Build

The app runs offline as a single HTML file with no external runtime. Open the built HTML directly in a Chromium browser. School-device policy and a live Classroom submission still need a teacher-side check before classroom use.

```sh
node build.mjs local-review
node smoke.mjs
```

For a PR review build from a clean checkout, use `node build.mjs pr-N` with the actual number. The build reports the artifact path. Open [the reference cube review sheet](reference-cubes/review.svg) separately to compare the five layouts.

## Build Identity

- Development release: **0.1.0 Bluebell**. The initial saved-draft format is `multiview-puzzle-cube-drafts-v1`; a future format change must migrate or preserve it.
- `build.mjs` reserves a build ordinal atomically in the checkout's Git-private ledger before the build, records UTC and the full source SHA, and derives the console output, file name, adjacent manifest, and visible app footer from the same ID. Dirty local builds also include an input fingerprint; PR builds require clean source. Run PR artifacts from the designated review checkout; other checkouts should use distinct local scopes so they do not allocate duplicate PR ordinals. GitHub Pages serves the separate gh-pages branch; review builds do not change it.
- Locations: build entry point `build.mjs`; latest build pointer `dist/latest.json`; identified directory/file and adjacent `build.json` under `dist/`; app footer from the embedded manifest; test runner reads the pointer. See [Build Identity](docs/BUILD_IDENTITY.md) for entry points, outputs, and the separately published classroom build.
