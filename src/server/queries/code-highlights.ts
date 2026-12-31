// Code grammar captures. Capture names are the eight code groups of the
// Highlight group vocabulary (§4.4); nothing outside them may appear here.
const brackets = `["(" ")" "[" "]" "{" "}"] @punctuation.bracket`;

const javascriptFamily = `(comment) @comment
(hash_bang_line) @comment
(string) @string
(template_string) @string
(template_substitution
  "\${" @punctuation.bracket
  "}" @punctuation.bracket)
(regex) @string
(number) @constant.numeric

[
  (true)
  (false)
  (null)
  (undefined)
  (this)
  (super)
] @keyword

[
  "as" "async" "await" "break" "case" "catch" "class" "const" "continue"
  "debugger" "default" "delete" "do" "else" "export" "extends" "finally"
  "for" "from" "function" "get" "if" "import" "in" "instanceof" "let" "new"
  "of" "return" "set" "static" "switch" "throw" "try" "typeof" "var" "void"
  "while" "with" "yield"
] @keyword

(function_declaration name: (identifier) @function)
(function_expression name: (identifier) @function)
(method_definition name: (property_identifier) @function)
(call_expression function: (identifier) @function)
(call_expression
  function: (member_expression property: (property_identifier) @function))
(variable_declarator name: (identifier) @function value: (arrow_function))

[
  "+" "-" "*" "/" "%" "**" "==" "!=" "===" "!==" "<" "<=" ">" ">=" "&&" "||"
  "!" "?" "??" "=" "+=" "-=" "*=" "/=" "%=" "**=" "&&=" "||=" "??=" "&=" "|="
  "^=" "<<=" ">>=" ">>>=" "=>" "++" "--" "&" "|" "^" "~" "<<" ">>" ">>>"
] @operator

${brackets}
`;

const typescriptOnly = `(enum_declaration name: (identifier) @type)
(predefined_type) @type
(type_identifier) @type

[
  "abstract" "accessor" "asserts" "declare" "enum" "implements" "infer"
  "interface" "is" "keyof" "namespace" "override" "private" "protected"
  "public" "readonly" "satisfies" "type" "using"
] @keyword
`;

const jsx = `(jsx_opening_element name: (identifier) @type)
(jsx_closing_element name: (identifier) @type)
(jsx_self_closing_element name: (identifier) @type)
`;

const luaQuery = `(comment) @comment
(string) @string
(number) @constant.numeric

[
  "and" "do" "else" "elseif" "end" "for" "function" "goto" "if" "in"
  "local" "not" "or" "repeat" "return" "then" "until" "while"
] @keyword
(break_statement) @keyword
[(nil) (true) (false)] @keyword

(function_declaration name: (identifier) @function)
(function_call name: (identifier) @function)

"=" @operator
(binary_expression operator: [
  "%" "&" "*" "+" "-" ".." "/" "//" "<" "<<" "<=" "==" ">" ">=" ">>" "^"
  "|" "~" "~="
] @operator)
(unary_expression operator: ["#" "-" "~"] @operator)

${brackets}
`;

const bashQuery = `(comment) @comment
[(string) (raw_string) (ansi_c_string) (translated_string) (heredoc_body)] @string
(number) @constant.numeric

[
  "case" "do" "done" "elif" "else" "esac" "export" "fi" "for" "function"
  "if" "in" "select" "then" "unset" "until" "while"
] @keyword

(command_name) @function
(function_definition name: (word) @function)

["&&" "||" "|" ">" ">>" "<" "<<"] @operator

${brackets}
`;

const jsonQuery = `(comment) @comment
(string) @string
(number) @constant.numeric
[(true) (false) (null)] @keyword

["[" "]" "{" "}"] @punctuation.bracket
`;

const htmlQuery = `(comment) @comment
(tag_name) @type
(attribute_name) @function
[(quoted_attribute_value) (attribute_value)] @string

["<" ">" "</" "/>"] @punctuation.bracket
"=" @operator
`;

export const codeHighlights = {
  typescript: `${javascriptFamily}${typescriptOnly}`,
  tsx: `${javascriptFamily}${typescriptOnly}${jsx}`,
  javascript: `${javascriptFamily}${jsx}`,
  lua: luaQuery,
  bash: bashQuery,
  json: jsonQuery,
  html: htmlQuery,
};
