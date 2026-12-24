# Scroll offset and row virtualization

Type: grilling
Status: open
Blocked by: 04

## Question

Which rows live in the DOM, and how does scrolling move the window?

Decide: the virtualization window (viewport rows plus how much overscan); whether scrolling is a native scroll container with a scrollbar and pixel offsets, or row-granular and keyboard-driven; how the total scroll height is known (spacer element?); how the window re-renders on scroll (replace children? reuse rows? how is the cursor's row kept highlighted?); whether the status/message row sits outside the scroll container; and whether the mouse wheel scrolls.
