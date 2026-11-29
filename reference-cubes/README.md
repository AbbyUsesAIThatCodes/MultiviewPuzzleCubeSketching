# Five Puzzle Cube Examples

Teacher review only. These are reference fixtures, not a student app release. Use [the visual review sheet](review.svg) to compare the assembled cubes, three layer maps, and separate pieces; see [the machine-readable cube definitions](examples.json) for integration.

- Same starting orientation for every layer: first row is back, last row is front; columns run left to right.
- Each example fills all 27 positions and has five or six pieces. Every piece contains at least four unit cubes and is connected by shared faces, not just edges or corners.
- Every model also passed a digital straight-pull check: one piece at a time, remaining pieces fixed. That is stronger than just a valid partition, but not a physical fit or animated-display test. The future animation is free to use a simple exploded view for the first classroom build.

| Example | Unit Cubes Per Piece (A–F) | Verified Pull Order |
| --- | --- | --- |
| Primrose | 7, 6, 5, 5, 4 | A back, B left, C right, D right |
| Bluebell | 6, 6, 6, 5, 4 | A left, B back, C front, D right |
| Foxglove | 8, 5, 5, 5, 4 | A back, B right, C front, D right |
| Marigold | 6, 5, 4, 4, 4, 4 | A right, B right, C right, D right, E left |
| Aster | 5, 5, 5, 4, 4, 4 | A right, B front, C left, D right, E right |

Pull the named piece fully clear before pulling the next one. The unlisted piece remains. Physical printing tolerances and paths to display trays are not covered.
