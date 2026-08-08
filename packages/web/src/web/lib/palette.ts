export interface Pastel {
  key: string;
  label: string;
  /** Card / chip fill */
  bg: string;
  /** Slightly deeper fill for headers and dots */
  solid: string;
  /** Readable ink on the pastel fill */
  ink: string;
  /** Hairline border */
  border: string;
}

export const PASTELS: Pastel[] = [
  { key: "pink", label: "Pink", bg: "#FBD9E4", solid: "#F2A8C4", ink: "#7A2547", border: "#F3C3D5" },
  { key: "peach", label: "Peach", bg: "#FBE0CF", solid: "#F5B98C", ink: "#7C4319", border: "#F3CCB2" },
  { key: "butter", label: "Butter", bg: "#FAF0C8", solid: "#EFD880", ink: "#6E5A12", border: "#EFE1A9" },
  { key: "mint", label: "Mint", bg: "#D6F1DE", solid: "#95DCB0", ink: "#1E5C39", border: "#B9E5C9" },
  { key: "sky", label: "Sky", bg: "#D6E8FA", solid: "#96C4EE", ink: "#1C4A75", border: "#B9D5F0" },
  { key: "lilac", label: "Lilac", bg: "#E4DCF8", solid: "#B7A5EC", ink: "#402B7A", border: "#CFC2F0" },
  { key: "sage", label: "Sage", bg: "#DFEBD7", solid: "#AFCD9A", ink: "#3F5730", border: "#C7DCB9" },
  { key: "sand", label: "Sand", bg: "#EFE4D6", solid: "#D6BC9C", ink: "#5F4830", border: "#E0CDB6" },
  { key: "blush", label: "Blush", bg: "#F8DAD6", solid: "#EFAAA2", ink: "#7A2E28", border: "#F0C4BE" },
  { key: "stone", label: "Stone", bg: "#E5E4EF", solid: "#B4B2CB", ink: "#3B3A52", border: "#D2D0E1" },
];

export const NEUTRAL_PASTEL: Pastel = {
  key: "none",
  label: "No theme",
  bg: "#F3EEF0",
  solid: "#D3C7CC",
  ink: "#5A4950",
  border: "#E4DADE",
};

export function pastel(key: string | null | undefined): Pastel {
  if (!key) return NEUTRAL_PASTEL;
  return PASTELS.find((p) => p.key === key) ?? NEUTRAL_PASTEL;
}
