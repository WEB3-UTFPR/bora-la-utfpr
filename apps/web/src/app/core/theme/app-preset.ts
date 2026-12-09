import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// Values are defined once in styles.css, from docs/design-tokens.md.
export const appPreset = definePreset(Aura, {
  semantic: {
    disabledOpacity: '1',
    focusRing: {
      width: '3px',
      style: 'solid',
      color: 'var(--color-text)',
      offset: '2px',
    },
    formField: {
      paddingX: 'var(--space-md)',
      paddingY: '12px',
      borderRadius: 'var(--radius-control)',
    },
    colorScheme: {
      light: {
        primary: {
          color: 'var(--color-primary)',
          contrastColor: 'var(--color-text)',
          hoverColor: 'var(--color-primary-hover)',
          activeColor: 'var(--color-primary-hover)',
        },
        text: {
          color: 'var(--color-text)',
          mutedColor: 'var(--color-text-muted)',
        },
        content: {
          background: 'var(--color-surface)',
          color: 'var(--color-text)',
        },
        formField: {
          background: 'var(--color-field)',
          filledBackground: 'var(--color-field)',
          filledHoverBackground: 'var(--color-secondary)',
          filledFocusBackground: 'var(--color-surface)',
          borderColor: 'transparent',
          hoverBorderColor: 'var(--color-border-subtle)',
          focusBorderColor: 'var(--color-primary)',
          shadow: 'none',
          focusRing: {
            width: '2px',
            style: 'solid',
            color: 'var(--color-focus)',
            offset: '2px',
            shadow: 'none',
          },
          color: 'var(--color-text)',
          disabledBackground: 'var(--color-disabled)',
          disabledColor: 'var(--color-text-muted)',
          invalidBorderColor: 'var(--color-danger)',
        },
      },
    },
  },
  components: {
    button: {
      root: {
        borderRadius: 'var(--radius-control)',
        paddingX: 'var(--space-lg)',
        paddingY: '12px',
        label: { fontWeight: '600' },
      },
      colorScheme: {
        light: {
          root: {
            primary: {
              background: 'var(--color-primary)',
              borderColor: 'var(--color-primary)',
              color: 'var(--color-text)',
              hoverBackground: 'var(--color-primary-hover)',
              hoverBorderColor: 'var(--color-primary-hover)',
              hoverColor: 'var(--color-text)',
              activeBackground: 'var(--color-primary-hover)',
              activeBorderColor: 'var(--color-primary-hover)',
              activeColor: 'var(--color-text)',
              focusRing: { color: 'var(--color-text)' },
            },
            secondary: {
              background: 'var(--color-secondary)',
              borderColor: 'var(--color-secondary)',
              color: 'var(--color-text)',
              hoverBackground: 'var(--color-border-subtle)',
              hoverBorderColor: 'var(--color-border-subtle)',
              hoverColor: 'var(--color-text)',
              activeBackground: 'var(--color-border-subtle)',
              activeBorderColor: 'var(--color-border-subtle)',
              activeColor: 'var(--color-text)',
            },
            danger: {
              background: 'var(--color-danger)',
              borderColor: 'var(--color-danger)',
              color: 'var(--color-surface)',
              hoverBackground: 'var(--color-danger)',
              hoverBorderColor: 'var(--color-danger)',
              hoverColor: 'var(--color-surface)',
              activeBackground: 'var(--color-danger)',
              activeBorderColor: 'var(--color-danger)',
              activeColor: 'var(--color-surface)',
              focusRing: { color: 'var(--color-text)' },
            },
          },
          outlined: {
            primary: {
              borderColor: 'var(--color-primary)',
              color: 'var(--color-text)',
              hoverBackground: 'var(--color-surface)',
              activeBackground: 'var(--color-surface)',
            },
            secondary: {
              borderColor: 'var(--color-secondary)',
              color: 'var(--color-text)',
              hoverBackground: 'var(--color-border-subtle)',
              activeBackground: 'var(--color-border-subtle)',
            },
          },
          // Botão só texto ("Sair"): texto escuro, porque o amarelo sobre branco não
          // tem contraste (#43). No Aura, a variante text.primary só define `color`.
          text: {
            primary: {
              color: 'var(--color-text)',
            },
          },
        },
      },
    },
    togglebutton: {
      root: {
        padding: '0',
        borderRadius: 'var(--radius-pill)',
        fontWeight: '600',
      },
      content: {
        padding: 'var(--space-sm)',
        borderRadius: 'var(--radius-pill)',
        checkedShadow: 'none',
      },
      colorScheme: {
        light: {
          root: {
            background: 'transparent',
            borderColor: 'transparent',
            hoverBackground: 'transparent',
            color: 'var(--color-text-muted)',
            hoverColor: 'var(--color-text)',
            checkedBackground: 'var(--color-primary)',
            checkedBorderColor: 'var(--color-primary)',
            checkedColor: 'var(--color-text)',
          },
          content: {
            checkedBackground: 'var(--color-primary)',
          },
        },
      },
    },
    selectbutton: {
      root: { borderRadius: 'var(--radius-pill)' },
    },
    // Avisos (sucesso, erro, alerta) e etiquetas com os cantos do protótipo (#43).
    message: {
      root: { borderRadius: 'var(--radius-control)' },
    },
    tag: {
      root: { borderRadius: 'var(--radius-pill)', padding: 'var(--space-xs) var(--space-sm)' },
    },
    checkbox: {
      // The checkbox keeps a visible border; the text field does not.
      root: { borderRadius: '6px' },
      colorScheme: {
        light: {
          root: {
            borderColor: 'var(--color-text-muted)',
            hoverBorderColor: 'var(--color-text)',
          },
        },
      },
    },
  },
});
