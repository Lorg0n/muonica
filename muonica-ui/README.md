# Muonica UI

The frontend consumes the neutral Muonica JSON model. It renders Markdown, notices, generic diagram blocks,
and generated technical slots without becoming part of the Java library's internal model.

Mermaid diagrams render automatically using the bundled runtime, without a CDN. Use the button in the diagram header to switch between the diagram and its source. The source is shown automatically if rendering fails. Other diagram types can use the optional
`globalThis.muonicaDiagramRenderers` registry; a registered `mermaid` renderer overrides the built-in one.

The checked-in Mermaid runtime is generated from the version pinned in `package-lock.json`. To update it,
change the dependency, run `npm ci` and `npm run build:mermaid`, and commit the updated runtime and license.

### Tailwind CSS

The UI ships a precompiled Tailwind stylesheet, so consumers do not need Node.js.
After changing Tailwind utility classes or `tailwind.config.cjs`, regenerate it:

```sh
cd muonica-ui
npm ci
npm run build:css
```
