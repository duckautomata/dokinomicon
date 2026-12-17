import Link from "@mui/material/Link";

// Same URL shape used in two ways: a global+capturing regex to find/split URLs
// inside larger text, and an anchored variant to test whether an entire
// trimmed string IS a URL. Built from one source so the rules stay in sync.
const URL_BODY = String.raw`https?:\/\/[^\s]+|www\.[^\s]+`;
const URL_REGEX_GLOBAL = new RegExp(`(${URL_BODY})`, "g");
const URL_REGEX_EXACT = new RegExp(`^(?:${URL_BODY})$`);

/**
 * Returns true if the given (trimmed) text is itself a URL, http://, https://,
 * or www.-prefixed. Use to decide whether a string should render as a clickable
 * link or as plain text.
 *
 * @param {string | null | undefined} text
 * @returns {boolean}
 */
export const isUrl = (text) => !!text && URL_REGEX_EXACT.test(text.trim());

/**
 * Turns a URL into an href, prefixing bare `www.` URLs with https:// so they
 * resolve as absolute links instead of relative paths.
 *
 * @param {string} url
 * @returns {string}
 */
export const toHref = (url) => {
    const trimmed = url.trim();
    return trimmed.startsWith("www.") ? `https://${trimmed}` : trimmed;
};

/**
 * Shortens a URL for use as visible link text by dropping the scheme and any
 * trailing slash. Callers that need a hard cap crop the rendered text with CSS,
 * which trims the tail to whatever actually fits instead of a character count.
 *
 * @param {string} url
 * @returns {string}
 */
export function formatUrlForDisplay(url) {
    if (!url) return url;

    return url
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/\/+$/, "");
}

/**
 * Renders text, converting URLs into clickable external links.
 *
 * @param {string} text - The input text to process
 * @returns {string|JSX.Element[]} The processed content with link elements
 */
export function renderTextWithLinks(text) {
    if (!text) return text;

    const parts = text.split(URL_REGEX_GLOBAL);

    return parts.map((part, index) => {
        // Use the anchored regex here so the test only matches when the whole
        // part is a URL (and avoids the global-regex `lastIndex` gotcha that
        // would skip matches on repeated `.test()` calls).
        if (URL_REGEX_EXACT.test(part)) {
            const href = part.startsWith("www.") ? `https://${part}` : part;
            return (
                <Link
                    key={index}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="hover"
                    onClick={(e) => e.stopPropagation()} // Prevent triggering parent click handlers
                >
                    {part}
                </Link>
            );
        }
        return part;
    });
}

/**
 * @param {string} text
 * @returns {string}
 */
export const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);
