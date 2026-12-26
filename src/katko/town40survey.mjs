// Ground survey in 960 × 540 painting units. Each lot has a fixed threshold
// and two *independent* eave limits. An asymmetric house moved into a narrow
// gap must not force a rail or the next threshold under its side wing.
export const lots40=[
 //   x   y    left right
 [344,419, 86, 54], // copperworks
 [222,355, 39, 81], // smithy
 [752,358, 52, 50], // garden
 [678,418, 38, 67], // kitchen
 [103,404, 69, 39], // loading yard
 [163,300,133,126], // castle hill
 [884,415, 69, 44], // apothecary
 [833,288, 81, 77], // east summit
 [688,300, 53, 56], // river watch
 [336,288, 43, 42], // west watch
];
// Downhill bridge approach, market lane, merchant row and quay. Keep the
// actors' feet on the painted road even when the viewport is panned.
const paths=[
 [[410,439],[467,437],[506,437],[538,428],[574,424],[602,426],[638,436],[670,438]],
 [[436,369],[459,377],[470,393],[461,407],[437,421],[417,435]],
 [[400,366],[419,369],[451,373],[501,366],[537,356]],
 [[670,454],[724,455],[797,453],[846,449],[910,447]],
];
export function district40(boxes,sx,sy,offset){
 boxes.market40={x:offset+369*sx,y:304*sy,w:182*sx,h:59*sy};
 boxes.streets40=paths.map(path=>path.map(([x,y])=>[offset+x*sx,y*sy]));
 return boxes;
}
// Points 0..9: siding ends. Other points are the public junctions. The
// middle of the arch is higher than either approach, not a straight chord.
export const switches40=[...lots40.map(([x,y])=>[x,y+15]),
 [163,318],[163,371],[181,435],[230,441],[417,437],[655,437],
 [787,444],[781,378],[659,315],[770,316]];
export const ways40=[
 [5,10],[9,10,[305,313],[220,314],[181,313]],[10,11,[157,340]],
 [11,1,[191,371]],[11,12,[175,394],[180,412]],[4,12,[125,432]],
 [12,13],[13,0,[280,443]],[0,14],[14,15,[502,436],[532,430],[565,427],[598,428],[631,437]],
 [15,3],[3,16,[731,446]],[16,6,[849,437]],
 [16,17,[786,413]],[17,2],[2,18,[666,370],[651,349]],
 [18,8],[8,19,[713,315]],[19,7],
 [15,18,[621,435],[614,423],[614,395],[631,363]],
];