import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import ArrangeObjectsRecipe from "../../../../design-system-react/recipes/arrange-objects.tsx";
import ArrangeObjectsSource from "../../../../design-system-react/recipes/arrange-objects.tsx?raw";
import AutoLayoutRecipe from "../../../../design-system-react/recipes/auto-layout.tsx";
import AutoLayoutSource from "../../../../design-system-react/recipes/auto-layout.tsx?raw";
import CanvasSelectionRecipe from "../../../../design-system-react/recipes/canvas-selection.tsx";
import CanvasSelectionSource from "../../../../design-system-react/recipes/canvas-selection.tsx?raw";
import ContactSheetRecipe from "../../../../design-system-react/recipes/contact-sheet.tsx";
import ContactSheetSource from "../../../../design-system-react/recipes/contact-sheet.tsx?raw";
import EditLayersRecipe from "../../../../design-system-react/recipes/edit-layers.tsx";
import EditLayersSource from "../../../../design-system-react/recipes/edit-layers.tsx?raw";
import ExportSizeRecipe from "../../../../design-system-react/recipes/export-size.tsx";
import ExportSizeSource from "../../../../design-system-react/recipes/export-size.tsx?raw";
import FontPreviewRecipe from "../../../../design-system-react/recipes/font-preview.tsx";
import FontPreviewSource from "../../../../design-system-react/recipes/font-preview.tsx?raw";
import GradientStopsRecipe from "../../../../design-system-react/recipes/gradient-stops.tsx";
import GradientStopsSource from "../../../../design-system-react/recipes/gradient-stops.tsx?raw";
import MixedOpacityRecipe from "../../../../design-system-react/recipes/mixed-opacity.tsx";
import MixedOpacitySource from "../../../../design-system-react/recipes/mixed-opacity.tsx?raw";
import PaintStackRecipe from "../../../../design-system-react/recipes/paint-stack.tsx";
import PaintStackSource from "../../../../design-system-react/recipes/paint-stack.tsx?raw";
import PinConstraintsRecipe from "../../../../design-system-react/recipes/pin-constraints.tsx";
import PinConstraintsSource from "../../../../design-system-react/recipes/pin-constraints.tsx?raw";
import RadiusTokenRecipe from "../../../../design-system-react/recipes/radius-token.tsx";
import RadiusTokenSource from "../../../../design-system-react/recipes/radius-token.tsx?raw";
import RenameArtboardRecipe from "../../../../design-system-react/recipes/rename-artboard.tsx";
import RenameArtboardSource from "../../../../design-system-react/recipes/rename-artboard.tsx?raw";
import ResizeFrameRecipe from "../../../../design-system-react/recipes/resize-frame.tsx";
import ResizeFrameSource from "../../../../design-system-react/recipes/resize-frame.tsx?raw";
import SplitInspectorRecipe from "../../../../design-system-react/recipes/split-inspector.tsx";
import SplitInspectorSource from "../../../../design-system-react/recipes/split-inspector.tsx?raw";
import ZoomToolbarRecipe from "../../../../design-system-react/recipes/zoom-toolbar.tsx";
import ZoomToolbarSource from "../../../../design-system-react/recipes/zoom-toolbar.tsx?raw";
import guide from "./editor-recipes.docs.md?raw";

const meta = {
  title: "Patterns/Editor Recipes",
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component: guide,
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function source(code: string) {
  return { docs: { source: { code, language: "tsx" } } };
}
export const MixedOpacity: Story = {
  name: "Adjust mixed opacity across a selection with one undo",
  render: () => <MixedOpacityRecipe />,
  parameters: source(MixedOpacitySource),
};

export const ResizeFrame: Story = {
  name: "Resize a frame with a locked aspect ratio",
  render: () => <ResizeFrameRecipe />,
  parameters: source(ResizeFrameSource),
};

export const AutoLayout: Story = {
  name: "Preview a layout as a row, column or grid",
  render: () => <AutoLayoutRecipe />,
  parameters: source(AutoLayoutSource),
};

export const EditLayers: Story = {
  name: "Rename, reorder and hide layers in a poster",
  render: () => <EditLayersRecipe />,
  parameters: source(EditLayersSource),
};

export const PaintStack: Story = {
  name: "Layer a tint over a base fill",
  render: () => <PaintStackRecipe />,
  parameters: source(PaintStackSource),
};

export const GradientStops: Story = {
  name: "Move and add stops in a linear gradient",
  render: () => <GradientStopsRecipe />,
  parameters: source(GradientStopsSource),
};

export const FontPreview: Story = {
  name: "Preview a headline in local document fonts",
  render: () => <FontPreviewRecipe />,
  parameters: source(FontPreviewSource),
};

export const CanvasSelection: Story = {
  name: "Select multiple canvas objects by keyboard or pointer",
  render: () => <CanvasSelectionRecipe />,
  parameters: source(CanvasSelectionSource),
  play: async ({ canvas, userEvent }) => {
    const photo = canvas.getByRole("button", { name: "Photo" });
    await userEvent.click(photo);
    await expect(canvas.getByRole("status")).toHaveTextContent("2 selected");
    await userEvent.click(
      canvas.getByRole("button", { name: "Clear selection" }),
    );
    await expect(photo).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Logo" }));
  },
};

export const PinConstraints: Story = {
  name: "Test object constraints when a frame grows",
  render: () => <PinConstraintsRecipe />,
  parameters: source(PinConstraintsSource),
};

export const ContactSheet: Story = {
  name: "Choose how many photographs fit on a contact sheet",
  render: () => <ContactSheetRecipe />,
  parameters: source(ContactSheetSource),
};

export const RadiusToken: Story = {
  name: "Bind a corner radius to a token or detach it",
  render: () => <RadiusTokenRecipe />,
  parameters: source(RadiusTokenSource),
};

export const SplitInspector: Story = {
  name: "Resize a text inspector beside a live canvas",
  render: () => <SplitInspectorRecipe />,
  parameters: source(SplitInspectorSource),
};

export const ZoomToolbar: Story = {
  name: "Zoom an artboard with a keyboard toolbar",
  render: () => <ZoomToolbarRecipe />,
  parameters: source(ZoomToolbarSource),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("125%");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("100%");
  },
};

export const RenameArtboard: Story = {
  name: "Rename an artboard in a dismissible popover",
  render: () => <RenameArtboardRecipe />,
  parameters: source(RenameArtboardSource),
};

export const ExportSize: Story = {
  name: "Calculate pixel dimensions for a scaled export",
  render: () => <ExportSizeRecipe />,
  parameters: source(ExportSizeSource),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("3×"));
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "1920 × 1080 px",
    );
    await userEvent.click(canvas.getByText("2×"));
  },
};

export const ArrangeObjects: Story = {
  name: "Align and distribute objects within a frame",
  render: () => <ArrangeObjectsRecipe />,
  parameters: source(ArrangeObjectsSource),
};
