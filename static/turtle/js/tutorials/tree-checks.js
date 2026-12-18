window.TURTLE_CHECKS = window.TURTLE_CHECKS || {};
TURTLE_CHECKS.tree = {
  setup:e=>ran(e)&&hasOp(e,'bgcolor'), top:e=>ran(e)&&usedFill(e,'green'),
  middle:e=>ran(e)&&countFilled(e,'green')>=2, bottom:e=>ran(e)&&countFilled(e,'green')>=3,
  trunk:e=>ran(e)&&usedFill(e,'brown'),
  star:e=>ran(e)&&usedFill(e,'yellow')&&usedCode(e,/for\s+\w+\s+in\s+range\s*\(\s*5\s*\)/),
  baubles:e=>ran(e)&&countDots(e)>=6, lights:e=>ran(e)&&stopped(e)&&countDots(e)>=50
};
