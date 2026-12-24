export function returnPath(value: string | null) {
  if (
    !value ||
    !/^\/(discover|pipeline|demos|meetings|analytics|settings|leads)(?:[/?]|$)/.test(
      value,
    ) ||
    value.includes("\\")
  ) {
    return "/discover";
  }
  return value;
}
