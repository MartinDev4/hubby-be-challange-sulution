const TEMPLATE_VAR_REGEX = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;

type TemplateVars = Record<string, string>;

export const renderTemplate = (
  template: string,
  vars: TemplateVars
): string => {
  return template.replace(TEMPLATE_VAR_REGEX, (_, key: string) => {
    if (!(key in vars)) {
      throw new Error(`Missing variable: ${key}`);
    }

    return vars[key];
  });
}

export const extractTemplateVars = (template: string): string[] => {
  const matches = template.matchAll(TEMPLATE_VAR_REGEX);

  const vars = Array.from(matches, (m) => m[1]);

  return Array.from(new Set(vars));
}