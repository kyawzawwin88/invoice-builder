## Why
The customer import upload step uses a bare browser file input. Users cannot drag a CSV onto the page, and a wrong file type or an oversized file is only reported after the upload round trip.

## What Changes
- The upload step replaces the file input with a liquid glass drop zone built on `react-dropzone`. It takes one CSV by drag and drop, or by click, Enter, or Space, and shows the chosen file name.
- The drop zone rejects a wrong file type, more than one file, and a file over 500 KB with an alert. A rejected file is cleared and is not submitted. The server keeps checking the same limits.
- `GlassDropzone` is a new shared component in `@invoice-builder/nextjs-app-shell`, built on `GlassSurface` and styled with `--lq-*` tokens. `react-dropzone` becomes a dependency of that package.
- The server action, column mapping, job polling, and result steps do not change.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/app-shell` (drop zone, styles), `packages/nextjs/customer` (import form). All six apps pick it up.
