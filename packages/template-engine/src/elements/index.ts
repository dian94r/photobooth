import { TemplateElementConfig, TemplateContextVariables } from '../types';
import { interpolateTemplateVariables } from '../variables/evaluator';

export interface RenderableElement extends TemplateElementConfig {
  resolvedText?: string;
}

export function prepareElementsForRendering(
  elements: TemplateElementConfig[],
  variables: TemplateContextVariables
): RenderableElement[] {
  return elements
    .slice()
    .sort((a, b) => (a.z_index ?? 0) - (b.z_index ?? 0))
    .map((elem) => {
      const renderable: RenderableElement = { ...elem };
      if (elem.text) {
        renderable.resolvedText = interpolateTemplateVariables(elem.text, variables);
      }
      return renderable;
    });
}
