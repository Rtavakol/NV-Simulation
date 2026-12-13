# MagLab Magnetic Field Simulation

Open the [custom wire editor](https://rtavakol.github.io/NV-Simulation/magnetic-field/#wire) or the [MagLab coil section](https://rtavakol.github.io/NV-Simulation/maglab.html#magnetic-coil). The simulator runs client-side. Model JSON, coordinates and results stay in the browser until you download them.

## Define a coil

Select **Custom wire**. Paste X, Y, Z in millimetres, one point per row, or load a CSV. Try this 40 mm square.

```csv
X,Y,Z
-20,-20,0
20,-20,0
20,20,0
-20,20,0
```

Select **Connect last point to first** and **Apply XYZ**. With 1 A, one turn and scale 1, the centre field is +28.284 µT along Z. Reverse the path to flip it. A positive current follows the listed vertices. Current, turns and current scale multiply. **+ Path** adds another path at zero current. Set its current to include it in the sum.

The solver integrates straight, zero-thickness segments. Use additional vertices to approximate curves. Open paths omit the return conductor. Consecutive duplicates are skipped. The .biot reader accepts the example start/goto syntax, optional cm or mm suffixes, bare metre values, a Z rotation via eulerPhi, and coaxial loops. Supply currents are copied into independent entries. Check the closure and current of each path after import. A saved JSON model preserves all paths.

## Inspect gradients

Switch **Plot** to **Gradient**. Each derivative is evaluated locally, independently of the scan axis. For example, ∂Bx/∂y uses the difference in Bx at y+h and y−h divided by 2h, with x and z held fixed. The default h is 0.01 mm. Compare with h/2. Keep the stencil away from ideal wires, block surfaces and other discontinuities.

Line plots show a single derivative or three derivatives of one component. Planes and volume slices show one component at a time. Gradient CSV contains coordinates, Bx, By, Bz, |B| and all nine derivatives in µT/mm (equivalently mT/m). Volume export includes all slices.

## Development

Serve the static files over HTTP for the Halbach optimizer worker. Run the tests with Node.js from the directory containing test.cjs.
