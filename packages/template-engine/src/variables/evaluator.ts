import { TemplateContextVariables } from '../types';

export function interpolateTemplateVariables(
  templateString: string,
  variables: TemplateContextVariables
): string {
  if (!templateString) return '';
  return templateString.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_, key) => {
    return variables[key] !== undefined ? String(variables[key]) : `{{${key}}}`;
  });
}
