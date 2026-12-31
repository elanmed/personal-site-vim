// Block grammar captures. Capture names are the Highlight group vocabulary (§4.4).
export const blockHighlights = `(atx_heading
  (atx_h1_marker)
  (inline) @markup.heading.1)
(atx_heading
  (atx_h2_marker)
  (inline) @markup.heading.2)
(atx_heading
  (atx_h3_marker)
  (inline) @markup.heading.3)
(atx_heading
  (atx_h4_marker)
  (inline) @markup.heading.4)
(atx_heading
  (atx_h5_marker)
  (inline) @markup.heading.5)
(atx_heading
  (atx_h6_marker)
  (inline) @markup.heading.6)

(setext_heading
  (paragraph
    (inline) @markup.heading.1)
  (setext_h1_underline))
(setext_heading
  (paragraph
    (inline) @markup.heading.2)
  (setext_h2_underline))

[
  (atx_h1_marker)
  (atx_h2_marker)
  (atx_h3_marker)
  (atx_h4_marker)
  (atx_h5_marker)
  (atx_h6_marker)
  (setext_h1_underline)
  (setext_h2_underline)
  (block_continuation)
  (thematic_break)
] @punctuation.special

(block_quote_marker) @markup.quote

[
  (list_marker_plus)
  (list_marker_minus)
  (list_marker_star)
  (list_marker_dot)
  (list_marker_parenthesis)
] @markup.list

(fenced_code_block_delimiter) @punctuation.delimiter

[
  (code_fence_content)
  (info_string)
] @markup.raw
`;
