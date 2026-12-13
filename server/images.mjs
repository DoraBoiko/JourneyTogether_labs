import { check } from "./domain.mjs";
export function imageData(value) {
  const data = String(value ?? "");
  if (!data) return "";
  check(
    data.length <= 450000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data),
    "Choose a compressed JPEG (up to 330 KB).",
  );
  const bytes = Buffer.from(data.split(",")[1], "base64");
  check(
    bytes.length >= 4 &&
      bytes[0] === 255 &&
      bytes[1] === 216 &&
      bytes.at(-2) === 255 &&
      bytes.at(-1) === 217,
    "Invalid JPEG image.",
  );
  return data;
}
