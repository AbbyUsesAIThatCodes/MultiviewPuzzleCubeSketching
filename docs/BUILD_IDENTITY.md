# Build Identity

- Release: 0.1.0 Bluebell. Browser draft compatibility: multiview-puzzle-cube-drafts-v1.
- Inputs: worksheet.html, workspace.js, reference-cubes/examples.json, and build.mjs.
- Build command: node build.mjs pr-N (clean review checkout), or node build.mjs local-LABEL for an isolated local build.
- Allocator: the Git-private puzzle-build-ledger under the designated checkout, per scope. It reserves a new number before artifact generation; rerunning the same build command increments the ordinal.
- Verification: node smoke.mjs opens the exact build recorded in dist/latest.json and compares the visible footer to the manifest. The same ID appears in the immediately adjacent build.json, output directory and HTML filename, and build console.
- Classroom deployment: GitHub Pages serves gh-pages/index.html. The separate classroom publication at 453bf0e contains Bluebell PR 4 Build 001. A review PR doesn't update it.
