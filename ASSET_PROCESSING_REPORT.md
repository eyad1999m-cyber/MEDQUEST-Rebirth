# Asset processing
The four supplied boards are preserved under assets/source/desk-rush. The approved indoor Desk Rush sheet guided the track composition and runner identity. The other boards establish costumes, collectibles and actions. Use scripts/assets.py with Pillow and NumPy to regenerate the processed assets and both JSON manifests.

The supplied sheets contain small poses among labels and borders. The bundled doctors use new, temporary rear-facing artwork, pending approval. Generated sheet gutters are checked for clear space, magenta is keyed, each frame is trimmed, and one scale factor is applied per doctor. Feet share a ground anchor on 256 px cells. Some actions reuse poses with world-space jump, dodge or impact motion. The run uses a mirrored passing pose. Generated indoor background and individually positioned desk props accompany extracted traffic and collectible artwork. Dark poster backdrops are removed only from connected corners. Color-keyed edges may need manual art review. Original images retain their original bytes.

Particles, count overlays and audio are generated at runtime. No pre-rendered audio files are required. A browser gameplay capture verified the rear-facing male doctor and three-lane room. Full art sign-off remains pending.

## V0.2 collectible corrections
Corrected source-coordinate rectangles for all five pickups, gate marker and traffic barrier. Regions in ASSET_MANIFEST.json refer to the original 1536 × 1024 board. Edge-connected background removal uses a writable mask. The coin, XP token, shield, boost and heart were visually inspected against neutral gray. The pack's cyan ring supplies the XP pickup effect. Shield shattering combines two halves of the supplied shield with procedural particles.
