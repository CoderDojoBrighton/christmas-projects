window.TURTLE_CHECKS = window.TURTLE_CHECKS || {};
TURTLE_CHECKS.snowman = {
  setup: e => ran(e) && hasOp(e, 'bgcolor'), base: e => ran(e) && drewCircle(e, 150),
  body: e => ran(e) && drewCircle(e, 100) && drewCircle(e, 70),
  face: e => ran(e) && countCircles(e, 8) >= 5 && usedFill(e, 'black'),
  nose: e => ran(e) && usedFill(e, 'orange'),
  hat: e => ran(e) && usedFill(e, 'red') && boundingBox(e).maxY >= 200,
  arms: e => ran(e) && usedColor(e, 'chocolate') && countPolys(e) >= 4
};
