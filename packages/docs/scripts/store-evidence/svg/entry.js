import { SceneGraph } from "@open-pencil/scene-graph";
import {
  createSVGNodes,
  renderNodesToSVG,
} from "@open-pencil/core/io/formats/svg";
window.pencil = { SceneGraph, createSVGNodes, renderNodesToSVG };
