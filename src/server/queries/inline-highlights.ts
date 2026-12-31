// Inline grammar captures. Capture names are the Highlight group vocabulary (§4.4).
export const inlineHighlights = `(emphasis) @markup.italic
(strong_emphasis) @markup.strong
(code_span) @markup.raw

(emphasis
  (emphasis_delimiter) @punctuation.delimiter)
(strong_emphasis
  (emphasis_delimiter) @punctuation.delimiter)
(code_span
  (code_span_delimiter) @punctuation.delimiter)

(inline_link
  ["[" "]" "(" ")"] @punctuation.delimiter)
(inline_link
  (link_title
    "\\"" @punctuation.delimiter))
(inline_link
  (link_text) @markup.link.label)
(inline_link
  (link_destination) @markup.link.url)

(strong_emphasis
  (inline_link
    (link_text) @markup.strong))
`;
