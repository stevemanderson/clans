// A whelp's sex (Growth stages PRD, REQ-8). It picks the body drawn for it and changes nothing else. No Phaser import.
export const SEXES = ["male", "female"] as const;
export type Sex = (typeof SEXES)[number];

// What an older record, or a whelp made with no choice, is given.
export const DEFAULT_SEX: Sex = "male";

// Shown in the lobby.
export const SEX_LABELS: Readonly<Record<Sex, string>> = { male: "Male", female: "Female" };
