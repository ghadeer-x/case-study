# Diagram layout and physics

| Scenario | What the reader can expect |
| --- | --- |
| [layout.groups](layout.test.ts) | Connected cards stay in one group. Arabic reverses the ranks. |
| [layout.labels](layout.test.ts) | Parallel links and a self-link have separate labels in both directions. A link to a missing card has no label. |
| [layout.moving](layout.test.ts) | A moved card keeps its loop and the order of its parallel labels. |
| [Repeat layout](layout.test.ts) | The same inputs give the same drawing. |
| [physics.settled](physics.test.ts) | A settled drawing has no overlap, linked dots sit closer than unlinked ones, the hub is the largest dot, and motion stops. |
| [Repeat physics](physics.test.ts) | The same dots and links give the same positions. |
| [Hold and release](physics.test.ts) | A held dot stays at its point and pulls its neighbors. Let go, it settles back. |
| [Change of dots](physics.test.ts) | Dots that remain keep their places, and a new dot starts beside its neighbor. |
| [Dot lines](physics.test.ts) | A line stops at each dot's edge, and a loop sits above its dot. |
