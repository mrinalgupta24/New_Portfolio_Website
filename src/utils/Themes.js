// Colour lives here and nowhere else. Every palette is solid colour: no gradients.
//   primary  = the accent as text and icons on the dark background
//   fill     = the accent as a solid fill (buttons, tags, the avatar ring)
//   onAccent = text colour on top of `fill`
//   accent2  = a deeper tone of the same hue, for secondary glows
const rgb = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

const make = ({ label, primary, fill, onAccent, deep, bg, bgLight }) => ({
    label,
    mode: "dark",
    primary,
    fill,
    onAccent,
    accent: fill,
    accent2: deep,
    // Kept under its old name so existing components need no changes: it is now a solid colour.
    gradient: fill,
    primaryRgb: rgb(primary),
    fillRgb: rgb(fill),
    deepRgb: rgb(deep),
    white: "#FFFFFF",
    black: "#000000",
    radius: "20px",
    bg,
    bgLight,
    text_primary: "#E2E8F0",
    text_secondary: "#94A3B8",
    card: "rgba(255, 255, 255, 0.03)",
    card_light: "rgba(18, 24, 38, 0.92)",
    border: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    shadow: "0 20px 60px -20px rgba(0, 0, 0, 0.7)",
    grid: "rgba(255, 255, 255, 0.045)",
    button: fill,
})

// One solid accent on near-black navy, picked from a teardown of admired portfolios: the best ones
// use a single solid hue (or none), never a gradient. Amber is warm against the cool navy and rare
// among developer sites, where teal-on-navy is the most-copied look.
export const palettes = {
    amber: make({ label: "Amber", primary: "#F5C451", fill: "#E8B04B", onAccent: "#0b0f17", deep: "#D4A24A", bg: "#0b0f17", bgLight: "#121826" }),
}

export const DEFAULT_PALETTE = "amber"

// The one theme the site uses.
export const siteTheme = palettes[DEFAULT_PALETTE]

// Backwards-compatible name.
export const darkTheme = siteTheme
