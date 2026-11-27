# Muonica UI

The frontend consumes the neutral Muonica JSON model. It renders Markdown, notices, generic diagram blocks,
and generated technical slots without becoming part of the Java library's internal model.

Diagram runtimes are optional and are not loaded from a CDN. Without a renderer, the UI keeps the original
diagram source visible.

### Tailwind CSS

The UI ships a precompiled Tailwind stylesheet, so consumers do not need Node.js.
After changing Tailwind utility classes or `tailwind.config.cjs`, regenerate it:

```sh
cd muonica-ui
npm ci
npm run build:css
```
