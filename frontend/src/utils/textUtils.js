/**
 * Utility to strip Markdown syntax from text for speech synthesis.
 * Removes bold, italic, code blocks, headers, links, etc.
 * @param {string} text - The text with Markdown
 * @returns {string} - Clean text
 */
export const stripMarkdown = (text) => {
    if (!text) return "";

    return text
        // Remove code blocks
        .replace(/```[\s\S]*?```/g, "Code block omitted.")
        .replace(/`([^`]+)`/g, "$1") // inline code
        // Remove images
        .replace(/!\[.*?\]\(.*?\)/g, "")
        // Remove links [text](url) -> text
        .replace(/\[([^\]]+)\]\(.*?\)/g, "$1")
        // Remove headers
        .replace(/^#+\s+/gm, "")
        // Remove bold/italic
        .replace(/(\*\*|__)(.*?)\1/g, "$2")
        .replace(/(\*|_)(.*?)\1/g, "$2")
        // Remove blockquotes
        .replace(/^>\s+/gm, "")
        // Remove horizontal rules
        .replace(/^-{3,}$/gm, "")
        // Remove list bullets
        .replace(/^[\*\-\+]\s+/gm, "")
        // Collapse whitespace
        .replace(/\s+/g, " ")
        .trim();
};
