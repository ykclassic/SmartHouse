# SmartHouse generated 3D assets

This directory is reserved for reviewed, optimized GLB assets used by the SmartHouse 3D display.

## Sofa proof of concept

Expected file:

`public/models/smarthouse/sofa.glb`

The model is loaded only when the build-time variable below is enabled:

```dotenv
NEXT_PUBLIC_SMARTHOUSE_SOFA_GLB_ENABLED=true
```

The default is disabled. If the model is missing or fails to load, SmartHouse renders the existing procedural sofa as a fallback.

## Asset contract

Before adding the file:

- Export as binary glTF (`.glb`).
- Keep the sofa centred around the origin.
- Target approximate extents of 2.55 world units wide, 1.30 high and 0.98 deep.
- Use a floor-contact origin and forward-facing orientation consistent with the existing sofa.
- Apply transforms and remove hidden geometry before export.
- Prefer baked PBR materials and bounded texture dimensions.
- Record file size, triangle count, texture dimensions and source/licence in the asset review record.
- Inspect the model in the actual SmartHouse scene on desktop and mobile.

Do not commit a placeholder, empty or unreviewed model. Do not enable the feature flag until the actual GLB is present and validated.
