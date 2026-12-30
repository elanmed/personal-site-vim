# Find highlight scope

Type: grilling Blocked by: 03

## Question

What does the **Find highlight** cover while a **Find** is pending — the **ScreenRow** the **MdCursor** is on, or the whole **MdRow**?

## Answer

The whole **MdRow** beyond the **MdCursor**, in the search direction — across the **ScreenRows** it wrapped onto, exactly the scope the **Find** itself scans (decision 03). A match on another **ScreenRow** of the same wrapped row is ranked, so the colour tells the reader where a find would land before the target key is pressed.

The **MdCursor**'s own cell and the cells behind it stay unranked.

