// A hex value with a 0x prefix, padded to `digits` characters.
export const hex = (value: number, digits: number) => `0x${value.toString(16).padStart(digits, "0")}`;
