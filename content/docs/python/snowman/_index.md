---
weight: 1
bookFlatSection: false
title: "Snowman"
---

## Python Snowman

Draw a snowman with Python turtle. Press **▶ Run** in the editor and follow the steps; your drawing appears beside the code.

{{< turtle-studio project="snowman" >}}

## 1. Set up the window

`import turtle` gives your program the drawing tools. We create a screen, set its size and colour, then make a pen called `t`.

{{% hint info %}}
**A variable** is a named place to keep a value. Here, `s` remembers the screen and `t` remembers the turtle pen, so we can use them later.
{{% /hint %}}

In the editor, use the Speed slider to change how fast the drawing plays. `t.speed(...)` is how you set it in normal Python. The final `turtle.done()` keeps the window open in normal Python; it does nothing in this browser editor.

```python
import turtle

# Set the background to blue
s = turtle.Screen()
s.bgcolor("skyblue")

# Create the turtle pen
t = turtle.Pen()
```

![Snowman drawing window](/christmas-projects/snowman/window.png)

## 2. Draw the base circle

We put the circle instructions in `draw_circle`, then call the function with a position, size and colours. A function lets us reuse the same drawing instructions for every circle.

{{% hint info %}}
**A function** is a named set of instructions. Values inside the parentheses are its inputs, called arguments. Change those inputs to draw a different circle.
{{% /hint %}}

{{< turtle-step project="snowman" step="base" >}}

![Base of the snowman](/christmas-projects/snowman/base.png)

## 3. Draw the body and head

Call `draw_circle` again for the middle and head. Their coordinates place them above the base, and smaller radii make them fit.

{{< turtle-step project="snowman" step="body" >}}

![Snowman body and head](/christmas-projects/snowman/body-head.png)

## 4. Add a face and buttons

More calls make the eyes, smile and buttons. Each call uses a new position while keeping the same drawing instructions.

{{< turtle-step project="snowman" step="face" >}}

![Snowman face and buttons](/christmas-projects/snowman/face-buttons.png)

## 5. Draw the nose

The turtle turns and moves to trace a small orange triangle. `goto` brings it back to the starting point to close the shape.

{{< turtle-step project="snowman" step="nose" >}}

![Snowman nose](/christmas-projects/snowman/nose.png)

## 6. Add a hat and ribbon

The hat and ribbon use turns, straight lines and fill colour. The turtle fills the shape between `begin_fill()` and `end_fill()`.

{{< turtle-step project="snowman" step="hat" >}}

![Snowman with hat](/christmas-projects/snowman/hat.png)

## 7. Add the arms

`draw_arm` packages the arm instructions into a function. Call it twice with different x positions to add both arms.

{{< turtle-step project="snowman" step="arms" >}}

![Finished snowman](/christmas-projects/snowman/snowman.png)

## What next?

Try changing the snowman’s colours or circle coordinates, or add another button. Use **Download** to save your drawing or your Python code.
