module.exports = {
  content: ["./src/main/resources/META-INF/muonica/**/*.{html,js}"],
  ...{
            theme: {
                extend: {
                    colors: {
                        ink: {
                            950: 'var(--muonica-bg)',
                            900: 'var(--muonica-surface)',
                            850: 'var(--muonica-surface-raised)',
                            800: 'var(--muonica-surface-hover)',
                            700: 'var(--muonica-border)',
                            600: 'var(--muonica-border-strong)',
                            500: 'var(--muonica-text-subtle)',
                            400: 'var(--muonica-text-muted)',
                            300: 'var(--muonica-text-muted)',
                            200: 'var(--muonica-text)',
                        },
                        white: 'var(--muonica-text-strong)',
                        primary: 'var(--muonica-primary)',
                        success: 'var(--muonica-success)',
                        danger: 'var(--muonica-danger)',
                    },
                    fontFamily: {
                        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
                    },
                },
            },
        }
};
