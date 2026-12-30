# Viewport motion landing

Type: grilling Blocked by: 19

## Question

Where do `H`, `M` and `L` land within the **Viewport**?

## Answer

`H` lands on the viewport's first **ScreenRow**; `L` on its last ScreenRow clamped to the Document's last ScreenRow; `M` on `topScreenRow + floor(rows / 2)`, clamped the same way. On the landed ScreenRow the **MdCursor** takes the row's first non-blank cell, falling back to the row's first cell when the row is blank throughout. Each is a jump, so the **desired column** becomes the landed screen column.

**Record**: the `H`/`M`/`L` bullet in spec §12.2.

