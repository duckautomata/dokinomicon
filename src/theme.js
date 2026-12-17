import { createTheme } from "@mui/material/styles";
import { site } from "./site";

// @fontsource-variable/roboto registers the font as "Roboto Variable"
const typography = {
    fontFamily: '"Roboto Variable", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    h3: { fontWeight: 700 },
    h4: { fontWeight: 700 },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
};

// Keyed by site id (see sites.config.js).
const accents = {
    doki: {
        dark: {
            main: "#8b5cf6",
            light: "#c084fc",
            dark: "#6d28d9",
            hover: "#a78bfa",
            contrastText: "#fff",
            soft: "rgba(139, 92, 246, 0.15)",
        },
        light: {
            main: "#7c3aed",
            light: "#c084fc",
            dark: "#5b21b6",
            hover: "#6d28d9",
            contrastText: "#fff",
            soft: "rgba(124, 58, 237, 0.12)",
        },
    },
    // White on these greens is hard to read, so filled buttons get dark text in both modes.
    mint: {
        dark: {
            main: "#10b981",
            light: "#34d399",
            dark: "#059669",
            hover: "#34d399",
            contrastText: "#0d0f1a",
            soft: "rgba(16, 185, 129, 0.15)",
        },
        light: {
            main: "#059669",
            light: "#047857",
            dark: "#047857",
            hover: "#047857",
            contrastText: "#0d0f1a",
            soft: "rgba(5, 150, 105, 0.12)",
        },
    },
};

const surfaces = {
    dark: {
        background: {
            default: "#0d0f1a",
            paper: "#161a27",
            inset: "#11141f",
        },
        text: {
            primary: "#f0f0f5",
            secondary: "#9ba0b5",
        },
        divider: "rgba(255, 255, 255, 0.08)",
        checker: "rgba(255, 255, 255, 0.03)",
        // Blue on every site, so an approved suggestion never looks like a completed one.
        info: { main: "#3b82f6" },
        error: { main: "#f87171" },
        success: { main: "#4ade80" },
        warning: { main: "#fbbf24" },
    },
    light: {
        background: {
            default: "#f8fafc",
            paper: "#ffffff",
            inset: "#f1f5f9",
        },
        text: {
            primary: "#0f172a",
            secondary: "#475569",
        },
        divider: "rgba(0, 0, 0, 0.1)",
        checker: "rgba(0, 0, 0, 0.04)",
        info: { main: "#2563eb" },
        error: { main: "#b91c1c" },
        success: { main: "#15803d" },
        warning: { main: "#b45309" },
    },
};

/**
 * Component defaults live in styleOverrides rather than defaultProps: Emotion's ThemeProvider
 * (see AppTheme.jsx) doesn't hand defaultProps to the components.
 *
 * @param {"light" | "dark"} mode
 */
const makeTheme = (mode) =>
    createTheme({
        typography,
        shape: {
            borderRadius: 8,
        },
        palette: {
            mode,
            primary: accents[site.id][mode],
            ...surfaces[mode],
        },
        components: {
            MuiButton: {
                styleOverrides: {
                    root: { textTransform: "none", boxShadow: "none", "&:hover, &:active": { boxShadow: "none" } },
                    // Its own color is the disabled text's, which is easy to miss.
                    loadingIndicator: ({ theme }) => ({ color: theme.palette.text.primary }),
                },
            },
            MuiToggleButton: {
                styleOverrides: {
                    // The same outline as the text fields these sit between.
                    root: {
                        textTransform: "none",
                        borderColor: `rgba(${mode === "dark" ? "255, 255, 255" : "0, 0, 0"}, 0.23)`,
                    },
                },
            },
        },
    });

export const darkTheme = makeTheme("dark");
export const lightTheme = makeTheme("light");

/**
 * The checkerboard that shows where an image is transparent. Use as an `sx` or `styled` value.
 *
 * @param {number} [size] - width of the repeating tile in px
 */
export const checkerboard =
    (size = 20) =>
    (theme) => ({
        backgroundColor: theme.palette.background.inset,
        backgroundImage: `conic-gradient(${theme.palette.checker} 25%, transparent 0 50%, ${theme.palette.checker} 0 75%, transparent 0)`,
        backgroundSize: `${size}px ${size}px`,
    });

const clickable = (theme) => ({
    display: "block",
    width: "100%",
    minWidth: 0,
    padding: 0,
    border: 0,
    background: "none",
    color: theme.palette.text.primary,
    font: "inherit",
    textAlign: "left",
    textDecoration: "none",
    cursor: "pointer",
    borderRadius: theme.shape.borderRadius,
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

/** Styles for the button around a Thumb. Use with `styled`. */
export const thumbButton = ({ theme }) => ({
    ...clickable(theme),
    "&:hover > :first-of-type": { borderColor: theme.palette.primary.main },
});

/** Styles for a link or button with a Thumb and text under it. Hovering highlights all of it. Use with `styled`. */
export const thumbCard = ({ theme }) => ({
    ...clickable(theme),
    "&:hover": {
        backgroundColor: theme.palette.action.hover,
        // The same color 8px further out, so the highlight has some room around the image and text.
        boxShadow: `0 0 0 8px ${theme.palette.action.hover}`,
    },
});
