import { cva, type VariantProps } from "class-variance-authority";

export const buttonVariants = cva(
  "ui-button relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none",
  {
    variants: {
      variant: {
        // Rangi va şakli ui.css'da (data-variant): utilita klassi uni bosib ketmasin.
        primary: "",
        glass: "",
        ghost: "",
        link: "",
      },
      size: {
        "40": "t-label",
        "48": "t-label-l",
        "56": "t-label-l",
      },
    },
    defaultVariants: { variant: "primary", size: "48" },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

/** Tugma ölçami va belgi ölçami. */
export const BUTTON_ICON_SIZE: Record<ButtonSize, number> = { "40": 18, "48": 20, "56": 22 };
