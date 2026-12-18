---
weight: 1
bookFlatSection: false
title: "Christmas Tree"
---

## Python Christmas Tree

Draw a Christmas tree with Python turtle. Press **▶ Run** in the editor and follow the steps; your drawing appears beside the code.

{{< turtle-studio project="tree" >}}

## 1. Set up the window

`import turtle` gives your program the drawing tools. We create a screen and a pen called `t` for drawing.

{{% hint info %}}
**A variable** is a named place to keep a value. Here, `s` remembers the screen and `t` remembers the turtle pen, so we can use them later.
{{% /hint %}}

In the editor, use the Speed slider to change how fast the drawing plays. `t.speed(...)` is how you set it in normal Python. The final `turtle.done()` keeps the window open in normal Python; it does nothing in this browser editor.

```python
import turtle

# Create the turtle pen
t = turtle.Pen()
```

![Tree drawing window](/christmas-projects/christmas-tree/window.png)

## 2. Draw the top of the tree

Move the turtle to the top, then trace a green triangle. `fillcolor`, `begin_fill()` and `end_fill()` choose and apply the colour inside a shape.

{{% hint info %}}
The middle of the drawing is `(0, 0)`. The first coordinate moves left or right; the second moves up or down.
{{% /hint %}}

{{< turtle-step project="tree" step="top" >}}

![Top of the tree](/christmas-projects/christmas-tree/top.png)

## 3. Draw the middle of the tree

Move a little lower and draw a wider triangle. `fd` and `lt` are short names for `forward` and `left`.

{{< turtle-step project="tree" step="middle" >}}

![Middle of the tree](/christmas-projects/christmas-tree/middle.png)

## 4. Draw the bottom of the tree

The bottom section is wider again. Adjust the position and distances to line up the branches.

{{< turtle-step project="tree" step="bottom" >}}

![Bottom of the tree](/christmas-projects/christmas-tree/bottom.png)

## 5. Add the trunk

Change the fill colour to brown, then trace the trunk beneath the branches.

{{< turtle-step project="tree" step="trunk" >}}

![Tree with trunk](/christmas-projects/christmas-tree/tree.png)

## 6. Add the star

The star uses a `for` loop to repeat the same two drawing instructions. `range(5)` supplies five turns around the loop.

{{% hint info %}}
A **loop** repeats instructions. With `for i in range(5)`, the indented instructions run five times.
{{% /hint %}}

{{< turtle-step project="tree" step="star" >}}

![Tree with star](/christmas-projects/christmas-tree/star.png)

## 7. Hang the baubles

Lift the pen to move between branches, then place a coloured dot at each position.

{{< turtle-step project="tree" step="baubles" >}}

![Tree with baubles](/christmas-projects/christmas-tree/baubles.png)

## 8. Make the lights flash

The colour names live in a list. The `%` operator wraps the counter around the list so the colours repeat.

{{% hint info %}}
`while True` repeats forever. In the editor, the lights flash for a while and then stop so you can carry on. Press Stop to stop them sooner, or Restart to watch again. In Instant mode they stop after a few seconds.
{{% /hint %}}

{{< turtle-step project="tree" step="lights" >}}

![Finished tree with lights](/christmas-projects/christmas-tree/lights.png)

## What next?

Try changing the tree or light colours, move the baubles, or add more lights. Use **Download** to save your drawing or your Python code.
