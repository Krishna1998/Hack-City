# Real 3D Bike Models (.glb)

Drop optimized PBR `.glb` motorcycle models into this folder and the game will automatically load them (with lean physics, player riding pose, shadows, and mobile-friendly fallback):

- `sportbike.glb`
- `cruiser.glb`
- `dirtbike.glb`
- `scooter.glb`
- `caferacer.glb`

Guidelines for best mobile performance:
- Orientation: facing `+Z` (front wheel forward)
- Recommended triangles: `< 25k` per bike (use Draco/meshopt compression if larger)
- If a file is missing, the game gracefully falls back to the built-in procedural 3D bike.
