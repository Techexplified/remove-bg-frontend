import type { WalkthroughStep } from "../types/walkthrough";

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "home-credits",
    target: "home-credits",
    section: "features",
    title: "Your credits",
    description: (plan) =>
      plan === "free"
        ? "See your free credits here. Starter adds monthly credits and unlocks paid tools."
        : plan
          ? "See your monthly credits and any available top-up credits here."
          : "See your available credit balance and any top-up credits here.",
  },
  {
    id: "home-history",
    target: "home-history",
    section: "features",
    title: "History",
    description: () => "Open History to find images you have processed before.",
  },
  {
    id: "home-account",
    target: "home-account",
    section: "features",
    title: "Account",
    description: () => "Manage your plan, billing, and account details here.",
  },
  {
    id: "home-insert",
    target: "home-insert",
    section: "features",
    title: "Use a Figma selection",
    description: () => "Select image layers on your Figma canvas, then insert them here.",
  },
  {
    id: "home-upload",
    target: "home-upload",
    section: "features",
    title: "Upload an image",
    description: () => "You can also choose an image file from your device.",
  },
  {
    id: "home-remove",
    target: "home-remove",
    section: "features",
    title: "Remove a background",
    description: () => "After adding an image, start background removal here. Review the preview before applying it.",
  },
  {
    id: "home-edit",
    target: "home-edit",
    section: "features",
    title: "Continue to Edit Studio",
    description: () => "Explore the editing tools next. You can enter Edit Studio even before adding an image.",
  },
  {
    id: "edit-refine",
    target: "edit-refine",
    section: "edit_studio",
    editTab: "refine",
    title: "Refine",
    description: () => "Adjust brightness, contrast, saturation, and opacity.",
  },
  {
    id: "edit-magic-brush",
    target: "edit-magic-brush",
    section: "edit_studio",
    editTab: "magic_brush",
    title: "Magic Brush",
    description: () => "Brush over an unwanted area, then remove the selected part.",
  },
  {
    id: "edit-filters",
    target: "edit-filters",
    section: "edit_studio",
    editTab: "filters",
    title: "Filters",
    description: () => "Try a filter preset and adjust its strength.",
  },
  {
    id: "edit-background",
    target: "edit-background",
    section: "edit_studio",
    editTab: "background",
    title: "Background",
    description: (plan) =>
      plan === "free"
        ? "Choose a color, gradient, or image background. Starter unlocks applying this feature."
        : "Choose a color, gradient, or image as your background.",
  },
  {
    id: "edit-resize",
    target: "edit-resize",
    section: "edit_studio",
    editTab: "resize",
    title: "Resize",
    description: (plan) =>
      plan === "free"
        ? "Set a preset or custom size. In Custom, the chain keeps width and height proportional; unlink it to set them independently. Starter unlocks applying resized exports."
        : "Choose a preset or enter custom dimensions. In Custom, the chain keeps width and height proportional; unlink it to set them independently.",
  },
  {
    id: "edit-undo-redo",
    target: "edit-undo-redo",
    section: "edit_studio",
    title: "Undo and redo",
    description: () =>
      "Undo reverses your latest edit; Redo restores it. Each button is available when there is an action to reverse or restore.",
  },
  {
    id: "edit-export-actions",
    target: "edit-export-actions",
    section: "edit_studio",
    title: "Download or add to Figma",
    description: () =>
      "With an image loaded, Download saves a copy to your device; Add to Figma places the result on your canvas.",
  },
];
